import type { ProviderId } from '../types';
import type { CodeArtifact, SelectorHealthReport } from './types';

interface ProviderSelectors {
  message: string;
  codeBlock: string;
  codeHeader: string;
  streaming: string;
  artifactCard?: string;
}

const SELECTOR_REGISTRY: Record<ProviderId, ProviderSelectors> = {
  claude: {
    message: '[data-testid="assistant-message"], .font-claude-response, .font-claude-message, [class*="claude-message"]',
    codeBlock: '[aria-label="Code"] pre code, pre code, pre',
    codeHeader: '[class*="code-block"] > div:first-child, pre > div:first-child',
    streaming: '[data-is-streaming="true"], button[aria-label*="Stop"]',
    artifactCard: '[data-testid="file-card-block"], [data-testid*="artifact"], [class*="artifact-block"]',
  },
  chatgpt: {
    message: '[data-message-author-role="assistant"], [data-testid*="assistant-message"]',
    codeBlock: 'pre code, pre',
    codeHeader: 'pre > div > div:first-child',
    streaming: 'button[data-testid="stop-button"], button[aria-label*="Stop streaming"]',
  },
  gemini: {
    message: 'model-response, .model-response-container, [data-test-id="model-response"]',
    codeBlock: 'pre code, code-block pre',
    codeHeader: '.code-block-decoration, .header-title',
    streaming: 'button[aria-label*="Stop"]',
  },
  deepseek: {
    message: '.ds-markdown, [class*="_assistant_message"]',
    codeBlock: '.md-code-block pre, pre code, pre',
    codeHeader: '.md-code-block-banner, .code-info',
    streaming: '[class*="stop"], button[aria-label*="Stop"]',
  },
  perplexity: {
    message: '[id^="markdown-content"]',
    codeBlock: 'pre code, pre',
    codeHeader: 'pre > div:first-child',
    streaming: 'button[aria-label*="Stop"]',
  },
  grok: {
    message: 'div.message-bubble, [data-testid="message-bubble"]',
    codeBlock: 'pre code, pre',
    codeHeader: 'pre > div:first-child',
    streaming: 'button[aria-label*="Stop"]',
  },
  copilot: {
    message: '[data-content="ai-message"]',
    codeBlock: 'pre code, pre',
    codeHeader: 'pre > div:first-child',
    streaming: 'button[aria-label*="Stop"]',
  },
};

const EXT_BY_LANG: Record<string, string> = {
  ts: 'ts',
  typescript: 'ts',
  tsx: 'tsx',
  js: 'js',
  javascript: 'js',
  jsx: 'jsx',
  py: 'py',
  python: 'py',
  json: 'json',
  css: 'css',
  html: 'html',
  sql: 'sql',
  sh: 'sh',
  bash: 'sh',
  yml: 'yml',
  yaml: 'yml',
  md: 'md',
};

const FILE_PATH_RE = /(?:^|[\s`'"(])([a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)+\.[a-zA-Z0-9]{1,8}|[a-zA-Z0-9_.-]+\.(?:tsx?|jsx?|py|json|css|html|sql|ya?ml|sh|md|toml))(?=$|[\s`'"):,])/m;

export const VERIFIED_CODING_PROVIDERS: ReadonlySet<ProviderId> = new Set([
  'claude',
  'chatgpt',
  'gemini',
  'deepseek',
]);

export function isExperimentalCodingSource(provider: ProviderId): boolean {
  return !VERIFIED_CODING_PROVIDERS.has(provider);
}

export function shouldAutoCaptureCodingSnapshot(
  provider: ProviderId,
  codingMode?: boolean,
): boolean {
  return provider === 'claude' || Boolean(codingMode);
}

export function extractClaudeTurnStatus(doc: Document = document): string[] {
  const nodes = Array.from(doc.querySelectorAll<HTMLElement>('[data-testid="TurnStatus"]'));
  const tasks: string[] = [];
  for (const node of nodes) {
    const label =
      node.querySelector<HTMLElement>('[data-morph-key]')?.textContent?.trim() ||
      node.querySelector<HTMLElement>('span[dir="auto"]')?.textContent?.trim() ||
      '';
    if (label && !tasks.includes(label)) {
      tasks.push(label.slice(0, 140));
    }
  }
  return tasks.slice(-12);
}

export function isProviderStreaming(provider: ProviderId, doc: Document = document): boolean {
  const sel = SELECTOR_REGISTRY[provider]?.streaming;
  if (!sel) return false;
  try {
    return doc.querySelector(sel) !== null;
  } catch {
    return false;
  }
}

export function guessPathFromContext(
  headerText: string,
  precedingText: string,
  firstLine: string,
): string | null {
  const candidates = [
    firstLine.match(/^(?:\/\/|#|\/\*)\s*(?:filepath|file)\s*:\s*([^\s*]+)/i)?.[1],
    headerText.match(FILE_PATH_RE)?.[1],
    precedingText.slice(-240).match(FILE_PATH_RE)?.[1],
  ];
  for (const c of candidates) {
    if (c && !/^https?:\/\//i.test(c) && c.length <= 120) return c.replace(/^\.\//, '');
  }
  return null;
}

function lineSet(content: string): Set<string> {
  return new Set(
    content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 3),
  );
}

export function jaccardSimilarity(a: string, b: string): number {
  const sa = lineSet(a);
  const sb = lineSet(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let intersection = 0;
  for (const line of sa) {
    if (sb.has(line)) intersection++;
  }
  const union = sa.size + sb.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function splitMultiFileBlock(content: string): Array<{ path?: string; content: string }> {
  const lines = content.split('\n');
  const markers: Array<{ idx: number; path: string }> = [];
  let firstNonEmptyIdx = 0;
  while (firstNonEmptyIdx < lines.length && lines[firstNonEmptyIdx].trim() === '') {
    firstNonEmptyIdx++;
  }
  for (let i = 0; i < lines.length; i++) {
    const line = i === firstNonEmptyIdx ? lines[i].trimStart() : lines[i];
    const m = line.match(/^(?:\/\/|#)\s*(?:filepath|file)\s*:\s*([^\s]+)\s*$/i);
    if (m) markers.push({ idx: i, path: m[1].replace(/^\.\//, '') });
  }
  if (markers.length <= 1) return [{ path: markers[0]?.path, content }];
  const parts: Array<{ path?: string; content: string }> = [];
  for (let i = 0; i < markers.length; i++) {
    const start = markers[i].idx + 1;
    const end = i + 1 < markers.length ? markers[i + 1].idx : lines.length;
    const chunk = lines.slice(start, end).join('\n');
    if (chunk.trim()) parts.push({ path: markers[i].path, content: chunk });
  }
  return parts.length ? parts : [{ content }];
}

export function extractCodeArtifacts(
  provider: ProviderId,
  doc: Document = document,
  now: number = Date.now(),
): { artifacts: CodeArtifact[]; health: SelectorHealthReport } {
  const cfg = SELECTOR_REGISTRY[provider];
  const msgEls = Array.from(doc.querySelectorAll<HTMLElement>(cfg.message));
  const rawBlocks: Array<{
    path: string | null;
    lang: string;
    content: string;
    messageIndex: number;
  }> = [];

  let matchedCodeBlocks = 0;
  msgEls.forEach((msgEl, msgIdx) => {
    const seenPres = new Set<Element>();
    const codeNodes = Array.from(msgEl.querySelectorAll<HTMLElement>(cfg.codeBlock));
    for (const node of codeNodes) {
      const pre = node.closest('pre') ?? node;
      if (seenPres.has(pre)) continue;
      seenPres.add(pre);
      matchedCodeBlocks++;

      const codeEl = pre.querySelector('code') ?? node;
      const rawContent = codeEl.textContent ?? '';
      const trimmedContent = rawContent.trim();
      if (!trimmedContent || trimmedContent.length < 8) continue;

      const langMatch = codeEl.className?.match(/language-([a-z0-9_-]+)/i);
      const lang = (langMatch?.[1] ?? 'txt').toLowerCase();
      const headerEl = pre.parentElement?.querySelector<HTMLElement>(cfg.codeHeader);
      const headerText = headerEl?.textContent?.trim() ?? '';
      const prevText = pre.previousElementSibling?.textContent?.trim() ?? '';

      for (const part of splitMultiFileBlock(rawContent)) {
        const firstLine = part.content.trimStart().split('\n')[0] ?? '';
        const guessed = part.path ?? guessPathFromContext(headerText, prevText, firstLine);
        rawBlocks.push({
          path: guessed,
          lang,
          content: part.content,
          messageIndex: msgIdx,
        });
      }
    }
  });

  // Unnamed block rule: language + similarity chaining -> "untitled-N.<ext>"
  const unnamed: Array<{ path: string; lang: string; content: string }> = [];
  let untitledSeq = 1;
  const artifacts: CodeArtifact[] = [];

  for (const blk of rawBlocks) {
    let resolvedPath = blk.path;
    if (!resolvedPath) {
      const match = unnamed.find(
        (u) => u.lang === blk.lang && jaccardSimilarity(u.content, blk.content) >= 0.45,
      );
      if (match) {
        resolvedPath = match.path;
        match.content = blk.content;
      } else {
        const ext = EXT_BY_LANG[blk.lang] ?? 'txt';
        resolvedPath = `untitled-${untitledSeq++}.${ext}`;
        unnamed.push({ path: resolvedPath, lang: blk.lang, content: blk.content });
      }
    }

    artifacts.push({
      id: `${provider}:${resolvedPath}`,
      path: resolvedPath,
      lang: blk.lang,
      content: blk.content,
      source: 'chat-block',
      messageIndex: blk.messageIndex,
      version: 1,
      status: 'created',
      updatedAt: now,
    });
  }

  let missedArtifactCards = 0;
  let missedCardLabels: string[] = [];
  if (cfg.artifactCard) {
    const cards = Array.from(doc.querySelectorAll<HTMLElement>(cfg.artifactCard));
    if (cards.length > 0) {
      missedArtifactCards = cards.length;
      missedCardLabels = cards
        .map((c) => c.querySelector('[data-testid="file-card-open"]')?.textContent?.trim() || 'file card')
        .slice(0, 3);
    }
  }

  const broken: string[] = [];
  if (msgEls.length === 0 && (doc.body?.textContent?.trim().length ?? 0) > 200) {
    broken.push(`message selector (${cfg.message})`);
  }
  if (missedArtifactCards > 0) {
    broken.push(`ZIP/file cards (${missedCardLabels.join(', ')}) — drop the downloaded .zip below`);
  }

  const health: SelectorHealthReport = {
    provider,
    ok: broken.length === 0,
    status: msgEls.length === 0 && broken.length === 0 ? 'idle' : broken.length ? 'selectors_broken' : 'healthy',
    matchedMessages: msgEls.length,
    matchedCodeBlocks,
    missedArtifactCards,
    broken,
    checkedAt: now,
  };

  return { artifacts, health };
}
