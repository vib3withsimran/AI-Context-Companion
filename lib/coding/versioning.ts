import type { CodeArtifact } from './types';

function computeOneLineSummary(prev: string, next: string): {
  summary: string;
  changedLineRanges: Array<{ start: number; end: number }>;
} {
  const prevLines = prev.split('\n');
  const nextLines = next.split('\n');
  const prevCounts = new Map<string, number>();
  for (const line of prevLines) {
    prevCounts.set(line, (prevCounts.get(line) ?? 0) + 1);
  }
  const nextCounts = new Map<string, number>();
  for (const line of nextLines) {
    nextCounts.set(line, (nextCounts.get(line) ?? 0) + 1);
  }

  let added = 0;
  let removed = 0;
  for (const [line, count] of nextCounts) {
    const diff = count - (prevCounts.get(line) ?? 0);
    if (diff > 0) added += diff;
  }
  for (const [line, count] of prevCounts) {
    const diff = count - (nextCounts.get(line) ?? 0);
    if (diff > 0) removed += diff;
  }

  const changedIndices: number[] = [];
  nextLines.forEach((line, idx) => {
    if (prevLines[idx] !== line) changedIndices.push(idx);
  });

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
  const usedIds = new Set<string>();
  for (const art of previous) {
    usedIds.add(art.id);
    const saved = byPath.get(art.path);
    byPath.set(art.path, {
      ...art,
      version: Math.max(art.version, saved?.version ?? 0),
      status: 'unchanged',
      changeSummary: undefined,
      changedLineRanges: undefined,
    });
  }

  const latestByPath = new Map<string, CodeArtifact>();
  for (const next of incoming) latestByPath.set(next.path, next);

  for (const next of latestByPath.values()) {
    const prev = byPath.get(next.path);
    if (!prev) {
      // A renamed file keeps its ID even when its original path is imported again.
      let id = next.id;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${next.id}:${suffix++}`;
      }
      usedIds.add(id);
      byPath.set(next.path, {
        ...next,
        id,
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

  const isTaken = artifacts.some((a)=> a.id !== id && a.path === clean)
  if (isTaken) return artifacts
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
  const mergedTarget = versionArtifacts(
    [tgt],
    [{ ...src, id: tgt.id, path: tgt.path }],
  )[0];
  return artifacts.flatMap((artifact) => {
    if (artifact.id === sourceId) return [];
    if (artifact.id === targetId) return [mergedTarget];
    return [{ ...artifact }];
  });
}
