import { countTokens } from '../tokens';
import type { ProviderId, Settings } from '../types';
import type {
  CapsuleDensity,
  CodeArtifact,
  CodingCapsuleEntry,
  ProgressState,
} from './types';

/** Approximate per-target-provider coding handoff token budgets (user-overridable). */
export const DEFAULT_PROVIDER_BUDGETS: Record<
  ProviderId,
  { lean: number; full: number }
> = {
  claude: { lean: 8_000, full: 24_000 },
  chatgpt: { lean: 8_000, full: 20_000 },
  gemini: { lean: 10_000, full: 32_000 },
  deepseek: { lean: 6_000, full: 16_000 },
  perplexity: { lean: 6_000, full: 12_000 },
  grok: { lean: 8_000, full: 16_000 },
  copilot: { lean: 6_000, full: 12_000 },
};

export function defaultDensityForTarget(target: ProviderId): CapsuleDensity {
  return target === 'claude' ? 'full' : 'lean';
}

export function resolveProviderBudget(
  target: ProviderId,
  density: CapsuleDensity,
  overrides?: Partial<Record<ProviderId, number>>,
): number {
  const custom = overrides?.[target];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 1_000) {
    return Math.round(custom);
  }
  return DEFAULT_PROVIDER_BUDGETS[target]?.[density] ?? 8_000;
}

const SIG_RE =
  /^\s*(?:export\s+(?:default\s+)?(?:async\s+)?(?:function|class|interface|type|const|enum)|(?:async\s+)?function\s+|class\s+|def\s+)/;

/**
 * Extract top-level signatures plus changed regions with +-3 lines of context (no diff-based fallback).
 */
export function renderSignaturesAndChangedRegions(artifact: CodeArtifact): string {
  const lines = artifact.content.split('\n');
  const keep = new Set<number>();

  lines.forEach((line, idx) => {
    if (SIG_RE.test(line)) keep.add(idx);
  });

  const ranges = artifact.changedLineRanges ?? [];
  if (ranges.length === 0) {
    // Include head/tail context if no specific changed ranges were tracked
    for (let i = 0; i < Math.min(20, lines.length); i++) keep.add(i);
    for (let i = Math.max(0, lines.length - 12); i < lines.length; i++) keep.add(i);
  } else {
    for (const r of ranges) {
      const from = Math.max(0, r.start - 3);
      const to = Math.min(lines.length - 1, r.end + 3);
      for (let i = from; i <= to; i++) keep.add(i);
    }
  }

  const sorted = Array.from(keep).sort((a, b) => a - b);
  const out: string[] = [];
  let prev = -1;
  for (const idx of sorted) {
    if (prev !== -1 && idx > prev + 1) {
      out.push(`// ... (${idx - prev - 1} lines omitted) ...`);
    }
    out.push(lines[idx]);
    prev = idx;
  }
  return out.join('\n');
}

export function buildAsciiTree(artifacts: CodeArtifact[]): string {
  if (artifacts.length === 0) return '(no code files captured)';
  return artifacts
    .map((a) => {
      const tag = a.status === 'modified' && a.changeSummary ? ` [${a.status}: ${a.changeSummary}]` : ` [${a.status}]`;
      return `├── ${a.path} (v${a.version})${tag}`;
    })
    .join('\n');
}

export function budgetArtifacts(
  artifacts: CodeArtifact[],
  progress: ProgressState,
  target: ProviderId,
  density: CapsuleDensity,
  settings?: Pick<Settings, 'codingBudgets'>,
): { entries: CodingCapsuleEntry[]; budgetTokens: number; totalTokens: number } {
  const budgetTokens = resolveProviderBudget(target, density, settings?.codingBudgets);

  // P0: progress + wrapper reserve
  const p0Reserve = countTokens(JSON.stringify(progress)) + 280;
  let remaining = Math.max(800, budgetTokens - p0Reserve);

  // P1 priority: modified/created newest first, then unchanged
  const priorityRank = (a: CodeArtifact) => (a.status === 'modified' ? 0 : a.status === 'created' ? 1 : 2);
  const ordered = [...artifacts].sort(
    (a, b) => priorityRank(a) - priorityRank(b) || b.updatedAt - a.updatedAt,
  );

  const entries: CodingCapsuleEntry[] = [];
  let used = p0Reserve;

  for (const art of ordered) {
    const fullTokens = countTokens(art.content);
    if (fullTokens <= remaining) {
      entries.push({ artifact: art, mode: 'full', renderedContent: art.content, tokens: fullTokens });
      remaining -= fullTokens;
      used += fullTokens;
      continue;
    }

    const regionText = renderSignaturesAndChangedRegions(art);
    const regionTokens = countTokens(regionText);
    if (regionTokens <= remaining) {
      entries.push({
        artifact: art,
        mode: 'changed_regions',
        renderedContent: regionText,
        tokens: regionTokens,
      });
      remaining -= regionTokens;
      used += regionTokens;
      continue;
    }

    entries.push({ artifact: art, mode: 'omitted', renderedContent: '', tokens: 0 });
  }

  return { entries, budgetTokens, totalTokens: used };
}
