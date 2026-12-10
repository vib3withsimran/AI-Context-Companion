import { unzipSync, strFromU8 } from 'fflate';
import { sanitizeCodingSecrets } from './sanitize';
import type { CodeArtifact } from './types';
import type { ProviderId } from '../types';

export const ZIP_CAPS = {
  MAX_FILE_BYTES: 200 * 1024, // 200 KB per file
  MAX_FILES: 2000,
  MAX_TOTAL_BYTES: 20 * 1024 * 1024, // 20 MB total uncompressed
} as const;

const IGNORED_DIRS = ['node_modules/', '.git/', 'dist/', 'build/', '.next/', '.output/', '__pycache__/', '.venv/', 'venv/'];
const LOCKFILES = new Set(['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'poetry.lock', 'Cargo.lock']);
const BINARY_EXTS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'svg', 'pdf', 'woff', 'woff2', 'ttf', 'eot',
  'mp4', 'webm', 'mp3', 'wav', 'zip', 'tar', 'gz', '7z', 'exe', 'dll', 'so', 'dylib', 'wasm', 'pyc',
]);

export interface ZipParseResult {
  artifacts: CodeArtifact[];
  skipped: { ignored: number; oversized: number; binary: number; secretFiles: number };
  redactedCount: number;
  totalBytes: number;
}

function shouldIgnorePath(rawPath: string): 'ignored' | 'binary' | 'secret' | null {
  const norm = rawPath.replace(/\\/g, '/').replace(/^\.\//, '');
  if (!norm || norm.endsWith('/')) return 'ignored';
  const lower = norm.toLowerCase();
  if (IGNORED_DIRS.some((d) => lower.includes(d) || lower.startsWith(d))) return 'ignored';
  const base = lower.split('/').pop() ?? '';
  if (LOCKFILES.has(base)) return 'ignored';
  if (base === '.env' || base.startsWith('.env.')) return 'secret';
  const ext = base.includes('.') ? base.split('.').pop() ?? '' : '';
  if (BINARY_EXTS.has(ext)) return 'binary';
  return null;
}

function inferLang(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? 'txt';
  const map: Record<string, string> = {
    ts: 'ts', tsx: 'tsx', js: 'js', jsx: 'jsx', py: 'py',
    json: 'json', md: 'md', css: 'css', html: 'html', sql: 'sql', yml: 'yml', yaml: 'yml', sh: 'sh',
  };
  return map[ext] ?? ext;
}

export function parseZipBuffer(
  bytes: Uint8Array,
  provider: ProviderId = 'claude',
  now: number = Date.now(),
): ZipParseResult {
  const entries = unzipSync(bytes);
  const artifacts: CodeArtifact[] = [];
  const skipped = { ignored: 0, oversized: 0, binary: 0, secretFiles: 0 };
  let redactedCount = 0;
  let totalBytes = 0;

  for (const [rawPath, data] of Object.entries(entries)) {
    if (artifacts.length >= ZIP_CAPS.MAX_FILES) break;
    const reason = shouldIgnorePath(rawPath);
    if (reason === 'ignored') { skipped.ignored++; continue; }
    if (reason === 'binary') { skipped.binary++; continue; }
    if (reason === 'secret') { skipped.secretFiles++; continue; }

    if (data.byteLength > ZIP_CAPS.MAX_FILE_BYTES) {
      skipped.oversized++;
      continue;
    }
    if (totalBytes + data.byteLength > ZIP_CAPS.MAX_TOTAL_BYTES) {
      skipped.oversized++;
      break;
    }

    totalBytes += data.byteLength;
    const rawText = strFromU8(data);
    // Skip binary-like content containing NUL bytes
    if (rawText.includes('\u0000')) {
      skipped.binary++;
      continue;
    }

    const { cleanText, count } = sanitizeCodingSecrets(rawText);
    redactedCount += count;

    const cleanPath = rawPath.replace(/\\/g, '/').replace(/^\.\//, '');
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

  return { artifacts, skipped, redactedCount, totalBytes };
}
