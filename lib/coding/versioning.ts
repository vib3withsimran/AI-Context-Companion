import type { CodeArtifact } from './types';

function computeOneLineSummary(prev: string, next: string): {
  summary: string;
  changedLineRanges: Array<{ start: number; end: number }>;
} {
  const prevLines = prev.split('\n');
  const nextLines = next.split('\n');
  const prevSet = new Set(prevLines);
  const nextSet = new Set(nextLines);

  let added = 0;
  let removed = 0;
  const changedIndices: number[] = [];

  nextLines.forEach((line, idx) => {
    if (!prevSet.has(line) || prevLines[idx] !== line) {
      if (prevLines[idx] !== line) changedIndices.push(idx);
      if (!prevSet.has(line)) added++;
    }
  });
  for (const line of prevLines) {
    if (!nextSet.has(line)) removed++;
  }

  // Merge adjacent changed line indices into compact ranges
  const ranges: Array<{ start: number; end: number }> = [];
  for (const idx of changedIndices) {
    const last = ranges[ranges.length - 1];
    if (last && idx <= last.end + 2) {
      last.end = idx;
    } else {
      ranges.push({ start: idx, end: idx });
    }
  }

  return {
    summary: `+${added}/-${removed} lines`,
    changedLineRanges: ranges,
  };
}

/**
 * Dedupe by normalized path, keep latest version, mark created/modified/unchanged,
 * and compute a 1-line change summary + changed line ranges (no diff-based fallback).
 */
export function versionArtifacts(
  previous: CodeArtifact[],
  incoming: CodeArtifact[],
): CodeArtifact[] {
  const byPath = new Map<string, CodeArtifact>();
  for (const art of previous) {
    byPath.set(art.path, { ...art, status: 'unchanged' });
  }

  for (const next of incoming) {
    const prev = byPath.get(next.path);
    if (!prev) {
      byPath.set(next.path, {
        ...next,
        version: 1,
        status: 'created',
      });
      continue;
    }

    if (prev.content === next.content) {
      byPath.set(next.path, {
        ...prev,
        messageIndex: next.messageIndex ?? prev.messageIndex,
        updatedAt: next.updatedAt,
      });
      continue;
    }

    const { summary, changedLineRanges } = computeOneLineSummary(prev.content, next.content);
    byPath.set(next.path, {
      ...next,
      id: prev.id,
      version: prev.version + 1,
      status: 'modified',
      changeSummary: summary,
      changedLineRanges,
    });
  }

  return Array.from(byPath.values());
}

export function renameArtifact(artifacts: CodeArtifact[], id: string, newPath: string): CodeArtifact[] {
  const clean = newPath.trim().replace(/^\.\//, '');
  if (!clean) return artifacts;
  return artifacts.map((a) => (a.id === id ? { ...a, path: clean } : a));
}

export function mergeArtifacts(
  artifacts: CodeArtifact[],
  sourceId: string,
  targetId: string,
): CodeArtifact[] {
  const src = artifacts.find((a) => a.id === sourceId);
  const tgt = artifacts.find((a) => a.id === targetId);
  if (!src || !tgt || sourceId === targetId) return artifacts;
  const merged = versionArtifacts(
    artifacts.filter((a) => a.id !== sourceId),
    [{ ...src, id: tgt.id, path: tgt.path }],
  );
  return merged;
}
