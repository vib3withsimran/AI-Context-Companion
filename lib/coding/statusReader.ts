import { extractHandoffSections } from '../handoff';
import type { Conversation } from '../types';
import type { ProgressState } from './types';

const CHECKPOINT_RE = /<<<HANDOFF_STATUS>>>([\s\S]*?)<<<END_HANDOFF_STATUS>>>/;
const STALE_MESSAGE_GAP = 4;
const CHECKPOINT_FIELDS = new Set([
  'goal',
  'stack',
  'done',
  'in_progress',
  'remaining',
  'files_changed',
  'known_errors',
  'how_to_run',
  'decisions',
]);

const splitList = (val: string): string[] =>
  val
    .split(/\s*[;|]\s*|\n\s*[-*]\s*/)
    .map((s) => s.replace(/^[-*]\s*/, '').trim())
    .filter(Boolean);

// Shell separators are part of a command; only separate explicit bullet items.
const splitRunInstructions = (val: string): string[] =>
  val
    .split(/\r?\n[ \t]*[-*][ \t]+/)
    .map((s) => s.replace(/^[-*][ \t]+/, '').trim())
    .filter(Boolean);

export function parseCheckpointReply(
  messages: Conversation['messages'],
  now: number = Date.now(),
): ProgressState | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role !== 'assistant') continue;
    const match = msg.text.match(CHECKPOINT_RE);
    if (!match) continue;

    const body = match[1];
    const fields: Record<string, string> = {};
    let currentKey = '';
    for (const rawLine of body.split(/\r?\n/)) {
      const kv = rawLine.match(/^([a-z_]+)\s*:\s*(.*)$/i);
      const key = kv?.[1].toLowerCase();
      if (kv && key && CHECKPOINT_FIELDS.has(key)) {
        currentKey = key;
        fields[currentKey] = kv[2].trim();
      } else if (currentKey && rawLine.trim()) {
        fields[currentKey] = `${fields[currentKey]}\n${rawLine.trim()}`.trim();
      }
    }

    const stack = splitList(fields.stack || '');
    const done = splitList(fields.done || '');
    const inProgress = splitList(fields.in_progress || '');
    const remaining = splitList(fields.remaining || '');
    const filesChanged = splitList(fields.files_changed || '');
    const errors = splitList(fields.known_errors || '').map((summary) => ({ summary }));
    const decisions = splitList(fields.decisions || '');
    const runInstructions = splitRunInstructions(fields.how_to_run || '');
    const parsedCount = [
      fields.goal,
      stack.length,
      done.length,
      inProgress.length,
      remaining.length,
      filesChanged.length,
      errors.length,
      decisions.length,
      runInstructions.length,
    ].filter(Boolean).length;
    const messagesSince = messages.length - 1 - i;

    return {
      goal: fields.goal || 'Continue coding session',
      stack,
      done,
      inProgress,
      remaining,
      filesChanged,
      errors,
      decisions,
      runInstructions,
      source: 'checkpoint-reply',
      confidence: parsedCount >= 4 ? 'high' : 'medium',
      capturedAt: now,
      messagesSinceCheckpoint: messagesSince,
      isStale: messagesSince > STALE_MESSAGE_GAP,
    };
  }
  return null;
}

const RUN_EXECUTABLES = ['npm', 'pnpm', 'yarn', 'bun', 'npx', 'pytest', 'python', 'cargo', 'go'];
const RUN_EXECUTABLE_RE = new RegExp(`\\b(?:${RUN_EXECUTABLES.join('|')})\\b`);
const RUN_EXECUTABLE_SCAN_RE = new RegExp(`\\b(?:${RUN_EXECUTABLES.join('|')})\\b`, 'g');
const RUN_COMMAND_RE = new RegExp(`\\b(?:${RUN_EXECUTABLES.join('|')})\\b[\\s\\S]*`);
const INLINE_PROSE_BOUNDARIES = new Set([
  'and',
  'after',
  'before',
  'because',
  'command',
  'for',
  'has',
  'have',
  'is',
  'if',
  'in',
  'installed',
  'now',
  'or',
  'please',
  'passing',
  'passed',
  'broken',
  'completed',
  'done',
  'failed',
  'successful',
  'succeeded',
  'should',
  'then',
  'to',
  'today',
  'updated',
  'using',
  'was',
  'were',
  'will',
  'with',
  'yesterday',
]);

function normalizeRunInstruction(value: string): string | null {
  let command = value
    .trim()
    .replace(/^[-*]\s*(?:\d+[.)]\s*)?/, '')
    .replace(/^[$>]\s*/, '')
    .replace(/^`+|`+$/g, '')
    .trim();

  command = command.replace(/[,!?]+$/, '').trim();
  if (command.endsWith('.') && !command.endsWith('...')) {
    command = command.slice(0, -1).trim();
  }
  command = command.replace(/`+$/g, '').trim();
  if (!RUN_EXECUTABLE_RE.test(command)) return null;

  const executableIndex = command.search(RUN_EXECUTABLE_RE);
  if (executableIndex > 0) {
    const prefix = command.slice(0, executableIndex).trim();
    if (prefix && !/^(?:run|execute|try|use)$/i.test(prefix)) return null;
  }

  command = command.slice(executableIndex).trim();
  let quote = '';
  let boundaryIndex = -1;
  for (let i = 0; i < command.length; i++) {
    const char = command[i];
    if ((char === '"' || char === "'") && command[i - 1] !== '\\') {
      quote = quote === char ? '' : quote || char;
      continue;
    }
    if (quote) continue;
    if (command.startsWith('&&', i) || command.startsWith('||', i) || char === ';' || char === '|') {
      boundaryIndex = i;
      break;
    }
    if (!/\s/.test(char)) continue;

    let tokenStart = i + 1;
    while (/\s/.test(command[tokenStart] || '')) tokenStart++;
    let tokenEnd = tokenStart;
    while (tokenEnd < command.length && !/\s/.test(command[tokenEnd])) tokenEnd++;
    const token = command.slice(tokenStart, tokenEnd).replace(/^[([{'"]+|[\])}'".,!?:]+$/g, '').toLowerCase();
    if (INLINE_PROSE_BOUNDARIES.has(token)) {
      boundaryIndex = i;
      break;
    }
  }

  if (boundaryIndex >= 0) command = command.slice(0, boundaryIndex).trim();
  command = command.replace(/`+$/g, '').trim();
  if (command.endsWith('.') && !command.endsWith('...')) command = command.slice(0, -1).trim();
  return RUN_COMMAND_RE.test(command) ? command : null;
}

function isCommandPrefix(value: string): boolean {
  return /^(?:(?:[-*]\s*|\d+[.)]\s*|[$>]\s*|(?:command|run)\s*:\s*)*)(?:(?:please\s+)?(?:run|execute|try|use))?$/i.test(
    value.trim(),
  );
}

function splitCommandSegments(text: string): Array<{ text: string; start: number }> {
  const segments: Array<{ text: string; start: number }> = [];
  let start = 0;
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if ((char === '"' || char === "'") && text[i - 1] !== '\\') {
      quote = quote === char ? '' : quote || char;
      continue;
    }
    if (quote) continue;

    let separatorLength = 0;
    if (text.startsWith('&&', i) || text.startsWith('||', i)) separatorLength = 2;
    else if (char === '\n' || char === ';' || char === '|') separatorLength = 1;
    if (!separatorLength) continue;

    segments.push({ text: text.slice(start, i), start });
    i += separatorLength - 1;
    start = i + 1;
  }
  segments.push({ text: text.slice(start), start });
  return segments;
}

function extractRunInstructions(text: string): string[] {
  const commands: string[] = [];
  const candidates: Array<{ start: number; command: string }> = [];

  const scanSegment = (segment: string, offset: number, allowBareExecutable: boolean) => {
    RUN_EXECUTABLE_SCAN_RE.lastIndex = 0;
    for (const match of segment.matchAll(RUN_EXECUTABLE_SCAN_RE)) {
      const start = match.index ?? 0;
      const prefix = segment.slice(0, start);
      if (allowBareExecutable ? prefix.trim() !== '' : !isCommandPrefix(prefix)) continue;

      const candidate = segment.slice(start).match(RUN_COMMAND_RE)?.[0];
      if (!candidate) continue;
      const normalized = normalizeRunInstruction(candidate);
      if (!normalized) continue;
      candidates.push({ start: offset + start, command: normalized });
    }
  };

  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    const start = match.index ?? 0;
    const contentStart = start + 1;
    for (const segment of splitCommandSegments(match[1])) {
      scanSegment(segment.text, contentStart + segment.start, true);
    }
  }

  const unquotedText = text.replace(/`[^`\n]*`/g, (quoted) => ' '.repeat(quoted.length));
  for (const segment of splitCommandSegments(unquotedText)) {
    scanSegment(segment.text, segment.start, false);
  }

  candidates.sort((a, b) => a.start - b.start);
  for (const candidate of candidates) {
    if (candidate.command && !commands.includes(candidate.command)) commands.push(candidate.command);
  }

  return commands.slice(-4);
}

export function extractHeuristicProgress(
  conv: Conversation,
  now: number = Date.now(),
): ProgressState {
  const sec = extractHandoffSections(conv);
  const errors: Array<{ summary: string; lastCommand?: string }> = [];
  const runInstructions: string[] = [];

  for (const m of conv.messages.slice(-8)) {
    const errLine = m.text.match(/(?:Error|TypeError|SyntaxError|ReferenceError|Failed):\s*([^\n]{5,160})/);
    if (errLine) errors.push({ summary: errLine[0].trim() });
    for (const command of extractRunInstructions(m.text)) {
      if (!runInstructions.includes(command)) runInstructions.push(command);
    }
  }

  return {
    goal: sec.problem,
    stack: [],
    done: sec.tried.slice(0, 4),
    inProgress: sec.latest ? [sec.latest.slice(0, 180)] : [],
    remaining: sec.next,
    errors: errors.slice(-4),
    decisions: sec.decisions,
    runInstructions: runInstructions.slice(-4),
    source: 'heuristic',
    confidence: 'low',
    capturedAt: now,
  };
}

/**
 * Merge checkpoint reply, Claude TurnStatus UI reader, and heuristic fallback.
 * Precedence: checkpoint-reply (high/medium) > ui-reader (medium) > heuristic (low).
 */
export function readProgressState(conv: Conversation, now: number = Date.now(), uiTasks: string[] = []): ProgressState {
  const heuristic = extractHeuristicProgress(conv, now);
  const checkpoint = parseCheckpointReply(conv.messages, now);
  if (checkpoint) {
    return {
      ...checkpoint,
      goal: checkpoint.goal || heuristic.goal,
      done: checkpoint.done.length ? checkpoint.done : uiTasks.length ? uiTasks : heuristic.done,
      remaining: checkpoint.remaining.length ? checkpoint.remaining : heuristic.remaining,
      errors: checkpoint.errors.length ? checkpoint.errors : heuristic.errors,
      decisions: checkpoint.decisions.length ? checkpoint.decisions : heuristic.decisions,
      runInstructions: checkpoint.runInstructions.length ? checkpoint.runInstructions : heuristic.runInstructions,
    };
  }

  if (uiTasks.length > 0) {
    return {
      ...heuristic,
      done: uiTasks,
      source: 'ui-reader',
      confidence: 'medium',
    };
  }

  return heuristic;
}
