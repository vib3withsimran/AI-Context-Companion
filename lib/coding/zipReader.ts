import { Unzip, UnzipInflate, UnzipPassThrough, strFromU8 } from 'fflate';
import { sanitizeCodingSecrets } from './sanitize';
import type { CodeArtifact } from './types';
import type { ProviderId } from '../types';

export const ZIP_CAPS = {
  MAX_COMPRESSED_BYTES: 25 * 1024 * 1024, // 25 MB compressed input cap
  MAX_FILE_BYTES: 200 * 1024, // 200 KB per file
  MAX_FILES: 2000,
  MAX_TOTAL_BYTES: 20 * 1024 * 1024, // 20 MB total uncompressed
} as const;

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.output', '__pycache__', '.venv', 'venv']);
const LOCKFILES = new Set(['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'poetry.lock', 'cargo.lock']);
const BINARY_EXTS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'svg', 'pdf', 'woff', 'woff2', 'ttf', 'eot',
  'mp4', 'webm', 'mp3', 'wav', 'zip', 'tar', 'gz', '7z', 'exe', 'dll', 'so', 'dylib', 'wasm', 'pyc',
]);

export interface ZipParseResult {
  artifacts: CodeArtifact[];
  skipped: {
    ignored: number;
    oversized: number;
    binary: number;
    secretFiles: number;
    unsafePaths: number;
    duplicates: number;
    sizeMismatch: number;
  };
  redactedCount: number;
  totalBytes: number;
}

/**
 * Rejects unsafe zip entry names: null bytes, backslashes, leading slashes,
 * Windows drive letters, or parent-directory traversal (`..`).
 */
export function isUnsafeZipPath(rawPath: string): boolean {
  if (!rawPath || rawPath.includes('\u0000')) return true;
  if (rawPath.includes('\\')) return true;
  if (rawPath.startsWith('/')) return true;
  if (/^[a-zA-Z]:/.test(rawPath)) return true;
  const cleaned = rawPath.replace(/^\.\//, '');
  const segments = cleaned.split('/');
  if (segments.some((seg) => seg === '..')) return true;
  return false;
}

function normalizePath(rawPath: string): string {
  return rawPath.replace(/^\.\//, '');
}

function shouldIgnorePath(norm: string): 'ignored' | 'binary' | 'secret' | null {
  if (!norm || norm.endsWith('/')) return 'ignored';
  const lower = norm.toLowerCase();
  const segments = lower.split('/');
  const base = segments.pop() ?? '';
  if (segments.some((segment) => IGNORED_DIRS.has(segment))) return 'ignored';
  if (LOCKFILES.has(base)) return 'ignored';
  if (base === '.env' || base.startsWith('.env.')) return 'secret';
  const ext = base.includes('.') ? base.split('.').pop() ?? '' : '';
  // Nested .zip (and other archives/binaries) are skipped as binary and never recursed
  if (BINARY_EXTS.has(ext)) return 'binary';
  return null;
}

function inferLang(path: string): string {
  const base = path.slice(path.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  if (dot === -1) return 'txt';
  const ext = base.slice(dot + 1).toLowerCase();
  const map: Record<string, string> = {
    ts: 'ts', tsx: 'tsx', js: 'js', jsx: 'jsx', py: 'py',
    json: 'json', md: 'md', css: 'css', html: 'html', sql: 'sql', yml: 'yml', yaml: 'yml', sh: 'sh',
  };
  return map[ext] ?? ext;
}

function concatChunks(chunks: Uint8Array[], totalLength: number): Uint8Array {
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export function parseZipBuffer(
  bytes: Uint8Array,
  provider: ProviderId = 'claude',
  now: number = Date.now(),
): ZipParseResult {
  if (bytes.byteLength > ZIP_CAPS.MAX_COMPRESSED_BYTES) {
    throw new Error(`Zip file exceeds ${ZIP_CAPS.MAX_COMPRESSED_BYTES / (1024 * 1024)} MB compressed limit`);
  }

  const artifacts: CodeArtifact[] = [];
  const skipped = {
    ignored: 0,
    oversized: 0,
    binary: 0,
    secretFiles: 0,
    unsafePaths: 0,
    duplicates: 0,
    sizeMismatch: 0,
  };
  const seenLowerPaths = new Set<string>();
  let redactedCount = 0;
  let totalInflatedBytes = 0;
  let totalCapReached = false;

  const unzipper = new Unzip((file) => {
    if (totalCapReached || artifacts.length >= ZIP_CAPS.MAX_FILES) {
      return;
    }

    if (isUnsafeZipPath(file.name)) {
      skipped.unsafePaths++;
      return;
    }

    const cleanPath = normalizePath(file.name);
    const reason = shouldIgnorePath(cleanPath);
    if (reason === 'ignored') { skipped.ignored++; return; }
    if (reason === 'binary') { skipped.binary++; return; }
    if (reason === 'secret') { skipped.secretFiles++; return; }

    const lowerKey = cleanPath.toLowerCase();
    if (seenLowerPaths.has(lowerKey)) {
      skipped.duplicates++;
      return;
    }
    seenLowerPaths.add(lowerKey);

    const declaredSize = typeof file.originalSize === 'number' ? file.originalSize : undefined;
    if (declaredSize !== undefined) {
      if (declaredSize > ZIP_CAPS.MAX_FILE_BYTES) {
        skipped.oversized++;
        return;
      }
      if (totalInflatedBytes + declaredSize > ZIP_CAPS.MAX_TOTAL_BYTES) {
        skipped.oversized++;
        totalCapReached = true;
        return;
      }
    }

    const chunks: Uint8Array[] = [];
    let entryBytes = 0;
    let entryAborted = false;

    file.ondata = (err, chunk, final) => {
      if (entryAborted || totalCapReached) return;
      if (err) {
        entryAborted = true;
        return;
      }

      if (chunk && chunk.byteLength > 0) {
        if (
          entryBytes + chunk.byteLength > ZIP_CAPS.MAX_FILE_BYTES ||
          totalInflatedBytes + chunk.byteLength > ZIP_CAPS.MAX_TOTAL_BYTES
        ) {
          entryAborted = true;
          if (totalInflatedBytes + chunk.byteLength > ZIP_CAPS.MAX_TOTAL_BYTES) {
            totalCapReached = true;
          }
          skipped.oversized++;
          file.terminate();
          return;
        }
        entryBytes += chunk.byteLength;
        totalInflatedBytes += chunk.byteLength;
        chunks.push(chunk);
      }

      if (final) {
        if (declaredSize !== undefined && entryBytes !== declaredSize) {
          skipped.sizeMismatch++;
          return;
        }
        const merged = concatChunks(chunks, entryBytes);
        const rawText = strFromU8(merged);
        if (rawText.includes('\u0000')) {
          skipped.binary++;
          return;
        }

        const { cleanText, count } = sanitizeCodingSecrets(rawText);
        redactedCount += count;

        artifacts.push({
          id: `${provider}:zip:${cleanPath}`,
          path: cleanPath,
          lang: inferLang(cleanPath),
          content: cleanText,
          source: 'zip',
          version: 1,
          status: 'created',
          updatedAt: now,
        });
      }
    };

    file.start();
  });

  unzipper.register(UnzipPassThrough);
  unzipper.register(UnzipInflate);

  // Feed in 64 KB chunks so totalCapReached can abort before inflating the entire stream
  const CHUNK_SIZE = 64 * 1024;
  for (let offset = 0; offset < bytes.byteLength; offset += CHUNK_SIZE) {
    if (totalCapReached) break;
    const end = Math.min(offset + CHUNK_SIZE, bytes.byteLength);
    const slice = bytes.subarray(offset, end);
    unzipper.push(slice, end === bytes.byteLength);
  }
  if (bytes.byteLength === 0) {
    unzipper.push(bytes, true);
  }

  return {
    artifacts,
    skipped,
    redactedCount,
    totalBytes: totalInflatedBytes,
  };
}
