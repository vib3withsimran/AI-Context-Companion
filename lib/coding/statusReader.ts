import { extractHandoffSections } from '../handoff';
import type { Conversation } from '../types';
import type { ProgressState } from './types';

const CHECKPOINT_RE = /<<<HANDOFF_STATUS>>>([\s\S]*?)<<<END_HANDOFF_STATUS>>>/;
const STALE_MESSAGE_GAP = 4;

const splitList = (val: string): string[] =>
  val
    .split(/\s*[;|]\s*|\n\s*[-*]\s*/)
    .map((s) => s.replace(/^[-*]\s*/, '').trim())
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
    for (const rawLine of body.split('\n')) {
      const kv = rawLine.match(/^([a-z_]+)\s*:\s*(.*)$/i);
      if (kv) {
        currentKey = kv[1].toLowerCase();
        fields[currentKey] = kv[2].trim();
      } else if (currentKey && rawLine.trim()) {
        fields[currentKey] = `${fields[currentKey]}\n${rawLine.trim()}`.trim();
      }
    }

    const parsedCount = Object.values(fields).filter(Boolean).length;
    const messagesSince = messages.length - 1 - i;

    return {
      goal: fields.goal || 'Continue coding session',
      stack: splitList(fields.stack || ''),
      done: splitList(fields.done || ''),
      inProgress: splitList(fields.in_progress || ''),
      remaining: splitList(fields.remaining || ''),
      errors: splitList(fields.known_errors || '').map((summary) => ({ summary })),
      decisions: splitList(fields.decisions || ''),
      runInstructions: splitList(fields.how_to_run || ''),
      source: 'checkpoint-reply',
      confidence: parsedCount >= 4 ? 'high' : 'medium',
      capturedAt: now,
      messagesSinceCheckpoint: messagesSince,
      isStale: messagesSince > STALE_MESSAGE_GAP,
    };
  }
  return null;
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
    const cmdLine = m.text.match(/\b((?:npm|pnpm|yarn|bun|npx|pytest|python|cargo|go)\s+[a-zA-Z0-9_.:/-]+)/);
    if (cmdLine && !runInstructions.includes(cmdLine[1])) runInstructions.push(cmdLine[1]);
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
export function readProgressState(
  conv: Conversation,
  now: number = Date.now(),
  uiTasks: string[] = [],
): ProgressState {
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
