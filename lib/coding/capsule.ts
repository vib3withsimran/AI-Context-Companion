import type { ProviderId, Settings } from '../types';
import { buildAsciiTree, budgetArtifacts, defaultDensityForTarget } from './budget';
import { RECEIVING_WRAPPER } from './checkpoint';
import { sanitizeCodingSecrets } from './sanitize';
import type { CapsuleDensity, CodeArtifact, CodingCapsule, ProgressState } from './types';

/** Compute a Markdown fence longer than any consecutive backtick run in content. */
export function dynamicFence(content: string): string {
  const matches = content.match(/`+/g) ?? [];
  let maxLen = 2;
  for (const m of matches) {
    if (m.length > maxLen) maxLen = m.length;
  }
  return '`'.repeat(maxLen + 1);
}

function escapeDataTags(text: string): string {
  return text.replace(/<\/handoff_data>/gi, '<\\/handoff_data>');
}

function renderProgressBlock(p: ProgressState, xml: boolean): string {
  const lines = [
    `Goal: ${p.goal}`,
    p.stack.length ? `Stack: ${p.stack.join(', ')}` : '',
    `Source: ${p.source} (confidence: ${p.confidence}${p.isStale ? ', STALE' : ''})`,
    p.done.length ? `Done:\n${p.done.map((d) => `- ${d}`).join('\n')}` : '',
    p.inProgress.length ? `In progress:\n${p.inProgress.map((d) => `- ${d}`).join('\n')}` : '',
    p.remaining.length ? `Remaining:\n${p.remaining.map((d) => `- ${d}`).join('\n')}` : '',
    p.errors.length ? `Errors:\n${p.errors.map((e) => `- ${e.summary}`).join('\n')}` : '',
    p.runInstructions.length ? `How to run:\n${p.runInstructions.map((r) => `- ${r}`).join('\n')}` : '',
    p.decisions.length ? `Decisions:\n${p.decisions.map((d) => `- ${d}`).join('\n')}` : '',
  ].filter(Boolean);

  if (xml) {
    return `<progress>\n${lines.join('\n')}\n</progress>`;
  }
  return `## Progress State\n${lines.join('\n')}`;
}

export function renderCodingCapsule(params: {
  chatId: string;
  provider: ProviderId;
  targetProvider: ProviderId;
  progress: ProgressState;
  artifacts: CodeArtifact[];
  density?: CapsuleDensity;
  settings?: Pick<Settings, 'codingBudgets'>;
}): CodingCapsule {
  const density = params.density ?? defaultDensityForTarget(params.targetProvider);
  const { entries, budgetTokens, totalTokens } = budgetArtifacts(
    params.artifacts,
    params.progress,
    params.targetProvider,
    density,
    params.settings,
  );
  const tree = buildAsciiTree(params.artifacts);
  const useXml = params.targetProvider === 'claude';

  const parts: string[] = [RECEIVING_WRAPPER, '', '<handoff_data untrusted="true">'];
  parts.push(renderProgressBlock(params.progress, useXml));
  parts.push(useXml ? `<tree>\n${tree}\n</tree>` : `## File Tree\n${tree}`);

  for (const entry of entries) {
    if (entry.mode === 'omitted') continue;
    const summaryAttr = entry.artifact.changeSummary ? ` summary="${entry.artifact.changeSummary}"` : '';
    if (useXml) {
      parts.push(
        `<file path="${entry.artifact.path}" lang="${entry.artifact.lang}" mode="${entry.mode}"${summaryAttr}>\n${escapeDataTags(entry.renderedContent)}\n</file>`,
      );
    } else {
      const fence = dynamicFence(entry.renderedContent);
      const label =
        entry.mode === 'changed_regions'
          ? `${entry.artifact.path} (signatures + changed regions${entry.artifact.changeSummary ? `, ${entry.artifact.changeSummary}` : ''})`
          : `${entry.artifact.path}${entry.artifact.changeSummary ? ` (${entry.artifact.changeSummary})` : ''}`;
      parts.push(`### ${label}\n${fence}${entry.artifact.lang}\n${escapeDataTags(entry.renderedContent)}\n${fence}`);
    }
  }

  parts.push('</handoff_data>');

  const rawText = parts.join('\n\n');
  const { cleanText, count } = sanitizeCodingSecrets(rawText);

  return {
    chatId: params.chatId,
    provider: params.provider,
    targetProvider: params.targetProvider,
    density,
    progress: params.progress,
    tree,
    files: entries,
    tokenEstimate: totalTokens,
    budgetTokens,
    redactedCount: count,
    budgetApproximate: true,
    text: cleanText,
  };
}
