import type { Conversation, Message, Settings } from './types';
import { PROVIDERS } from './providers';
import { complete } from './llm';

const SENT = /(?<=[.!?])\s+|\n+/;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n).trimEnd() + '…' : s);

function sentences(text: string): string[] {
  return text.replace(/```[\s\S]*?```/g, ' ').split(SENT).map((s) => s.trim()).filter((s) => s.length > 15);
}
function codeBlocks(msgs: Message[]): string[] {
  const out: string[] = [];
  for (const m of msgs) for (const b of m.text.match(/```[\s\S]*?```/g) ?? []) out.push(b);
  return out;
}
function pick(msgs: Message[], re: RegExp, max: number): string[] {
  const seen = new Set<string>();
  for (const m of msgs) for (const s of sentences(m.text)) if (re.test(s) && !seen.has(s)) seen.add(clip(s, 220));
  return [...seen].slice(-max);
}
const list = (items: string[], empty: string) => (items.length ? items.map((i) => `- ${i}`).join('\n') : `- ${empty}`);

export function handoffLocal(c: Conversation): string {
  const users = c.messages.filter((m) => m.role === 'user');
  const bots = c.messages.filter((m) => m.role === 'assistant');
  const tried = bots.slice(-6).map((m) => clip(sentences(m.text)[0] ?? m.text.split('\n')[0], 200)).filter(Boolean);
  const decisions = pick(c.messages, /\b(decided|let's go with|we'll use|we will use|going with|chose|settled on|agreed|the plan is|recommend)\b/i, 6);
  const next = pick(c.messages.slice(-6), /\b(next|todo|to do|still need|remaining|should also|follow[- ]up|then we)\b/i, 5);
  const code = codeBlocks(c.messages.slice(-8)).slice(-3);
  const lastUser = users.at(-1)?.text;

  return [
    `# Context handoff: ${c.title}`,
    `Continuing from ${PROVIDERS[c.provider].name} (${new Date().toLocaleDateString()}). Read this fully, then continue from "Next steps".`,
    `## Problem\n${clip(users[0]?.text ?? 'Not detected.', 1200)}`,
    `## What has been tried\n${list(tried, 'Nothing captured.')}`,
    `## Decisions made\n${list(decisions, 'No explicit decisions detected.')}`,
    `## Relevant code\n${code.length ? code.join('\n\n') : '_No code captured._'}`,
    `## Next steps\n${list(next, 'Continue from the latest message below.')}`,
    `## Latest request\n${clip(lastUser ?? '', 800) || '_None._'}`,
  ].join('\n\n');
}

const SYSTEM = `You write context handoff notes so another AI assistant can continue a conversation seamlessly.
From the transcript produce markdown with exactly these sections: "# Context handoff: <short title>", "## Problem", "## What has been tried", "## Decisions made", "## Relevant code" (keep only code that matters, in fenced blocks), "## Next steps", "## Latest request".
Be concise and factual. Do not invent anything not in the transcript. Address the next assistant directly in one opening line.`;

export async function buildHandoff(c: Conversation, settings: Settings): Promise<{ text: string; mode: 'ai' | 'local' }> {
  if (settings.anthropicKey) {
    const transcript = c.messages.map((m) => `${m.role.toUpperCase()}:\n${m.text}`).join('\n\n---\n\n').slice(-60000);
    const text = await complete(settings.anthropicKey, settings.model, SYSTEM, `Source: ${PROVIDERS[c.provider].name}\n\n${transcript}`, 2500);
    return { text, mode: 'ai' };
  }
  return { text: handoffLocal(c), mode: 'local' };
}
