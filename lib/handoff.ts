import type { CapsuleOptions, Conversation, Handoff, Message, Settings } from './types';
import { DEFAULT_CAPSULE_OPTIONS } from './types';
import { PROVIDERS } from './providers';
import { completeWithSettings } from './llm';

export const SAVED_HANDOFFS_LIMIT = 50;
export const SAVED_HANDOFFS_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * What stays saved: a handoff older than a year is dropped, and the 50-entry cap
 * applies to what remains. Both rules live here so the read path and the save
 * path cannot disagree about which entries exist.
 */
export function retainHandoffs(history: Handoff[], now: number = Date.now()): Handoff[] {
  const cutoff = now - SAVED_HANDOFFS_MAX_AGE_MS;
  // `>=`, because a handoff exactly a year old is not yet older than a year.
  return history.filter((h) => h.createdAt >= cutoff).slice(0, SAVED_HANDOFFS_LIMIT);
}

const SENT = /(?<=[.!?])\s+|\n+/;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n).trimEnd() + '…' : s);

function parseFencedBlocks(text: string): {
  blocks: string[];
  prose: string;
  unclosedFence: { character: '`' | '~'; length: number } | null;
} {
  const ranges: { start: number; end: number }[] = [];
  let opening: { start: number; character: '`' | '~'; length: number } | null = null;
  let position = 0;

  while (position < text.length) {
    const start = position;
    while (position < text.length && text[position] !== '\r' && text[position] !== '\n') position++;
    const line = text.slice(start, position);
    if (text[position] === '\r' && text[position + 1] === '\n') position += 2;
    else if (position < text.length) position++;

    if (opening) {
      const closing = line.match(/^ {0,3}(`+|~+)[ \t]*$/);
      if (closing && closing[1][0] === opening.character && closing[1].length >= opening.length) {
        ranges.push({ start: opening.start, end: position });
        opening = null;
      }
      continue;
    }

    const candidate = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!candidate) continue;
    const character = candidate[1][0] as '`' | '~';
    if (character === '`' && candidate[2].includes('`')) continue;
    opening = { start, character, length: candidate[1].length };
  }

  const unclosedFence = opening ? { character: opening.character, length: opening.length } : null;
  if (opening) ranges.push({ start: opening.start, end: text.length });

  let prose = '';
  let cursor = 0;
  for (const range of ranges) {
    prose += `${text.slice(cursor, range.start)}\n`;
    cursor = range.end;
  }
  prose += text.slice(cursor);

  return {
    blocks: ranges.map(({ start, end }) => text.slice(start, end)),
    prose,
    unclosedFence,
  };
}

function sentencesFromProse(text: string): string[] {
  return text
    .split(SENT)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
}

function sentences(text: string): string[] {
  return sentencesFromProse(parseFencedBlocks(text).prose);
}

function codeBlocks(msgs: Message[]): string[] {
  const out: string[] = [];
  for (const m of msgs) {
    out.push(...parseFencedBlocks(m.text).blocks);
  }
  return out;
}

function closeUnterminatedFence(block: string): string {
  const { unclosedFence } = parseFencedBlocks(block);
  if (!unclosedFence) return block;
  const newline = /(?:\r\n|\n|\r)$/.test(block) ? '' : '\n';
  return `${block}${newline}${unclosedFence.character.repeat(unclosedFence.length)}`;
}

function pick(msgs: Message[], re: RegExp, max: number): string[] {
  const seen = new Set<string>();
  for (const m of msgs) {
    for (const s of sentences(m.text)) {
      if (re.test(s) && !seen.has(s)) seen.add(clip(s, 240));
    }
  }
  return [...seen].slice(-max);
}

const list = (items: string[], empty: string) =>
  items.length ? items.map((i) => `- ${i}`).join('\n') : `- ${empty}`;

const LOCAL_TRANSCRIPT_LIMIT = 40_000;
const TRANSCRIPT_SEPARATOR = '\n\n---\n\n';
const TRANSCRIPT_OMISSION_NOTICE = '_[Transcript content omitted to stay within the 40,000-character limit.]_';
const MESSAGE_TRUNCATION_NOTICE = '\n\n[Newest message shortened to fit the transcript limit.]';

function markdownFenceState(text: string): { char: '`' | '~'; length: number; start: number } | null {
  let open: { char: '`' | '~'; length: number; start: number } | null = null;
  let lineStart = 0;

  while (lineStart <= text.length) {
    const lineEnd = text.indexOf('\n', lineStart);
    const line = text.slice(lineStart, lineEnd === -1 ? text.length : lineEnd);
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);

    if (fence) {
      const marker = fence[1];
      const char = marker[0] as '`' | '~';
      if (!open) {
        if (char !== '`' || !fence[2].includes('`')) {
          open = { char, length: marker.length, start: lineStart };
        }
      } else if (char === open.char && marker.length >= open.length && /^[ \t]*$/.test(fence[2])) {
        open = null;
      }
    }

    if (lineEnd === -1) break;
    lineStart = lineEnd + 1;
  }

  return open;
}

function safePrefix(text: string, maxLength: number, reservedLength = 0): string {
  let end = Math.min(text.length, maxLength - reservedLength);
  if (end > 0) {
    const last = text.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end--;
  }
  return text.slice(0, end);
}

function truncateNewestMessage(message: Message, maxLength: number): string {
  const label = `**${message.role.toUpperCase()}**:\n`;
  const contentLimit = maxLength - label.length - MESSAGE_TRUNCATION_NOTICE.length;
  let content = safePrefix(message.text, contentLimit);
  let openFence = markdownFenceState(content);
  let fenceClose = '';

  while (openFence) {
    const requiredClose = `\n${openFence.char.repeat(openFence.length)}`;
    content = safePrefix(message.text, contentLimit, requiredClose.length);
    openFence = markdownFenceState(content);
    if (!openFence) {
      fenceClose = '';
      break;
    }

    fenceClose = `\n${openFence.char.repeat(openFence.length)}`;
    if (content.length + fenceClose.length <= contentLimit) break;
  }

  return `${label}${content}${fenceClose}${MESSAGE_TRUNCATION_NOTICE}`;
}

function buildLocalTranscript(messages: Message[]): string {
  if (!messages.length) return '';

  const messageLengths = messages.map((message) => `**${message.role.toUpperCase()}**:\n`.length + message.text.length);
  const completeLength =
    messageLengths.reduce((total, length) => total + length, 0) + TRANSCRIPT_SEPARATOR.length * (messages.length - 1);

  if (completeLength <= LOCAL_TRANSCRIPT_LIMIT) {
    return messages.map((message) => `**${message.role.toUpperCase()}**:\n${message.text}`).join(TRANSCRIPT_SEPARATOR);
  }

  const noticeSeparator = `${TRANSCRIPT_OMISSION_NOTICE}${TRANSCRIPT_SEPARATOR}`;
  const availableLength = LOCAL_TRANSCRIPT_LIMIT - noticeSeparator.length;
  const retained: Message[] = [];
  let retainedLength = 0;

  for (let index = messages.length - 1; index >= 0; index--) {
    const separatorLength = retained.length ? TRANSCRIPT_SEPARATOR.length : 0;
    const nextLength = retainedLength + separatorLength + messageLengths[index];
    if (nextLength > availableLength) break;
    retained.push(messages[index]);
    retainedLength = nextLength;
  }

  let transcriptMessages: string[];
  if (!retained.length) {
    transcriptMessages = [truncateNewestMessage(messages[messages.length - 1], availableLength)];
  } else {
    transcriptMessages = retained.reverse().map((message) => `**${message.role.toUpperCase()}**:\n${message.text}`);
  }

  return `${noticeSeparator}${transcriptMessages.join(TRANSCRIPT_SEPARATOR)}`;
}

// ---------------- Secret & Credential Sanitizer ----------------
export function sanitizeSecrets(text: string): { cleanText: string; count: number } {
  let count = 0;
  // Cap pathological inputs to guarantee linear-time completion in the browser
  let cleanText = text.length > 500_000 ? text.slice(0, 500_000) : text;

  const patterns: [RegExp, string][] = [
    [/-----BEGIN [A-Z ]{1,32} PRIVATE KEY-----[\s\S]{1,16384}?-----END [A-Z ]{1,32} PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]'],
    [/sk-ant-[a-zA-Z0-9_-]{20,256}/g, '[REDACTED_ANTHROPIC_KEY]'],
    [/sk-(?:proj-)?[a-zA-Z0-9_-]{20,256}/g, '[REDACTED_OPENAI_KEY]'],
    [/gsk_[a-zA-Z0-9]{20,256}/g, '[REDACTED_GROQ_KEY]'],
    [/AIza[0-9A-Za-z-_]{35,64}/g, '[REDACTED_GOOGLE_KEY]'],
    [/gh[pousr]_[a-zA-Z0-9]{36,256}/g, '[REDACTED_GITHUB_TOKEN]'],
    [/glpat-[a-zA-Z0-9_-]{20,256}/g, '[REDACTED_GITLAB_TOKEN]'],
    [/AKIA[0-9A-Z]{16}/g, '[REDACTED_AWS_KEY]'],
    [/xox[baprs]-[0-9a-zA-Z]{10,48}/g, '[REDACTED_SLACK_TOKEN]'],
    [/(?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{24,128}/g, '[REDACTED_STRIPE_KEY]'],
    [/ey[A-Za-z0-9_-]{10,512}\.[A-Za-z0-9_-]{10,512}(?:\.[A-Za-z0-9_.+/=-]{0,512})?/g, '[REDACTED_JWT]'],
    [/Bearer\s+[a-zA-Z0-9_.-]{24,512}/gi, 'Bearer [REDACTED_TOKEN]'],
    [/(postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/([^:\s]{1,128}):([^@\s]{1,256})@/gi, '$1://$2:[REDACTED_PASSWORD]@'],
    [/(?<=(?:[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|PASSWD)|password|passwd|secret|api_key|access_token|private_key)\s*[:=]\s*['"]?)(?!\[REDACTED_)[^\s'"]{6,256}(?=['"]?)/gi, '[REDACTED_SECRET]'],
    [/[a-zA-Z0-9_.+-]{1,64}@[a-zA-Z0-9-]{1,63}(?:\.[a-zA-Z0-9-]{1,63})+/g, '[REDACTED_EMAIL]'],
  ];

  for (const [re, rep] of patterns) {
    const matches = cleanText.match(re);
    if (matches) {
      count += matches.length;
      cleanText = cleanText.replace(re, rep);
    }
  }

  return { cleanText, count };
}

// ---------------- Structured Sections Extraction ----------------
export interface HandoffSections {
  title: string;
  providerName: string;
  problem: string;
  tried: string[];
  decisions: string[];
  code: string[];
  next: string[];
  latest: string;
  transcript: string;
}

export function extractHandoffSections(c: Conversation): HandoffSections {
  const users = c.messages.filter((m) => m.role === 'user');
  const bots = c.messages.filter((m) => m.role === 'assistant');

  const tried = bots
    .slice(-6)
    .map((m) => {
      const prose = parseFencedBlocks(m.text).prose;
      const firstLine = prose.split('\n').find((line) => line.trim()) ?? '';
      return clip(sentencesFromProse(prose)[0] ?? firstLine, 220);
    })
    .filter(Boolean);

  const decisions = pick(
    c.messages,
    /\b(decided|let's go with|we'll use|we will use|going with|chose|settled on|agreed|the plan is|recommend|using)\b/i,
    6,
  );

  const next = pick(
    c.messages.slice(-6),
    /\b(next|todo|to do|still need|remaining|should also|follow[- ]up|then we|step)\b/i,
    5,
  );

  const code = codeBlocks(c.messages.slice(-8)).slice(-3);
  const lastUser = users.at(-1)?.text;

  const transcript = buildLocalTranscript(c.messages);

  return {
    title: c.title,
    providerName: PROVIDERS[c.provider]?.name || 'Unknown Provider',
    problem: clip(users[0]?.text ?? 'Not detected.', 1200),
    tried,
    decisions,
    code,
    next,
    latest: clip(lastUser ?? '', 800) || '_None._',
    transcript,
  };
}

export function renderCapsule(
  sec: HandoffSections,
  opts: CapsuleOptions = DEFAULT_CAPSULE_OPTIONS,
): { text: string; sanitizedCount: number } {
  const continuation = opts.includeNext ? 'continue from "Next steps"' : 'continue from the available context';
  const parts: string[] = [
    `# Context handoff: ${sec.title}`,
    `Continuing from ${sec.providerName} (${new Date().toLocaleDateString()}). Read this fully, then ${continuation}.`,
  ];

  if (opts.includeProblem) {
    parts.push(`## Problem / Goal\n${sec.problem}`);
  }
  if (opts.includeTried) {
    parts.push(`## What has been tried & outcomes\n${list(sec.tried, 'Nothing captured.')}`);
  }
  if (opts.includeDecisions) {
    parts.push(`## Decisions made & constraints\n${list(sec.decisions, 'No explicit decisions detected.')}`);
  }
  if (opts.includeCode) {
    const code = sec.code.map(closeUnterminatedFence);
    parts.push(`## Relevant code\n${code.length ? code.join('\n\n') : '_No code captured._'}`);
  }
  if (opts.includeNext) {
    const emptyNext = opts.includeLatest
      ? 'Continue from the latest request below.'
      : 'Continue using the available context.';
    parts.push(`## Next steps\n${list(sec.next, emptyNext)}`);
  }
  if (opts.includeLatest) {
    parts.push(`## Latest request\n${sec.latest}`);
  }
  if (opts.includeTranscript && sec.transcript) {
    parts.push(`## Full conversation transcript\n${sec.transcript}`);
  }

  const raw = parts.join('\n\n');
  const { cleanText, count } = sanitizeSecrets(raw);
  return { text: cleanText, sanitizedCount: count };
}

const SYSTEM = `You write context handoff notes so another AI assistant can continue a conversation seamlessly.
From the transcript produce markdown with exactly these sections: "# Context handoff: <short title>", "## Problem / Goal", "## What has been tried & outcomes", "## Decisions made & constraints", "## Relevant code" (keep only code that matters, in fenced blocks), "## Next steps", "## Latest request".
Be concise, factual, and dense. Do not invent anything not in the transcript. Address the next assistant directly in one opening line.`;

export async function buildHandoff(
  c: Conversation,
  settings: Settings,
  opts: CapsuleOptions = DEFAULT_CAPSULE_OPTIONS,
): Promise<{ text: string; mode: 'ai' | 'local'; sanitizedCount: number; sections: HandoffSections; providerUsed: string; error?: string }> {
  const sections = extractHandoffSections(c);
  let apiError: string | undefined;

  if (settings.llmProvider !== 'local') {
    const rawTranscript = c.messages
      .map((m) => `${m.role.toUpperCase()}:\n${m.text}`)
      .join('\n\n---\n\n')
      .slice(-60000);

    // CRITICAL: Sanitize secrets from input transcript BEFORE sending to external LLM
    const { cleanText: sanitizedTranscript, count: inputSanitizedCount } = sanitizeSecrets(rawTranscript);

    try {
      const res = await completeWithSettings(
        settings,
        SYSTEM,
        `Source: ${PROVIDERS[c.provider].name}\n\n${sanitizedTranscript}`,
        2500,
      );
      if (res.text) {
        // Double-layer defense: sanitize model output as well
        const { cleanText, count: outputSanitizedCount } = sanitizeSecrets(res.text);
        return {
          text: cleanText,
          mode: 'ai',
          sanitizedCount: inputSanitizedCount + outputSanitizedCount,
          sections,
          providerUsed: res.providerUsed,
        };
      }
    } catch (e: any) {
      apiError = e.message || 'API request failed';
    }
  }

  const { text, sanitizedCount } = renderCapsule(sections, opts);
  return {
    text,
    mode: 'local',
    sanitizedCount,
    sections,
    providerUsed: apiError ? `Local Heuristics (API Fallback)` : 'Local Heuristics',
    error: apiError,
  };
}
