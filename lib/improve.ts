import type { Settings } from './types';
import { completeWithSettings } from './llm';

const SYSTEM = `You improve prompts written for AI assistants.
Rules: preserve the user's intent, language, names, code and constraints exactly. Make it clearer and more specific only where it is vague.
Do NOT add new requirements, roles, or filler. Keep length within ~15% of the original (shorter is fine).
Return ONLY the improved prompt, no commentary.`;

const FILLERS: [RegExp, string][] = [
  [/\b(hi|hello|hey)( there)?[,!.]?\s+/gi, ''],
  [/\b(i was wondering if you could|could you please|can you please|would you mind|i would like you to|i want you to|please)\b[, ]*/gi, ''],
  [/\b(kindly|basically|actually|just|really|very|simply)\b\s*/gi, ''],
  [/\b(thanks|thank you)( in advance)?[.!]*\s*$/gi, ''],
];

export function improveLocal(input: string): string {
  let t = input.replace(/\r/g, '').trim();
  if (!t) return t;
  // never touch fenced code
  const parts = t.split(/(```[\s\S]*?```)/g);
  t = parts
    .map((p) => {
      if (p.startsWith('```')) return p;
      let s = p;
      for (const [re, rep] of FILLERS) s = s.replace(re, rep);
      s = s.replace(/[ \t]{2,}/g, ' ').replace(/([!?.,])\1{1,}/g, '$1').replace(/\s+([,.!?])/g, '$1');
      // turn "do A and then B; C" chains into numbered steps
      const chain = s.split(/\s*(?:;|\band then\b|\bafter that\b|\bthen\b)\s+/i).filter(Boolean);
      if (chain.length >= 3 && s.length < 600 && !s.includes('\n')) {
        s = 'Do the following in order:\n' + chain.map((c, i) => `${i + 1}. ${cap(c.replace(/[.]+$/, ''))}`).join('\n');
      }
      return s.replace(/(^|[.!?]\s+|\n)([a-z])/g, (_, a, b) => a + b.toUpperCase());
    })
    .join('')
    .trim();
  if (!/[.!?:`)\]]$/.test(t) && !t.includes('\n')) t += '.';
  return t;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export async function improvePrompt(
  input: string,
  settings: Settings,
): Promise<{ text: string; mode: 'ai' | 'local'; providerUsed: string }> {
  if (settings.llmProvider !== 'local') {
    try {
      const res = await completeWithSettings(settings, SYSTEM, input, 1200);
      if (res.text) {
        return { text: res.text, mode: 'ai', providerUsed: res.providerUsed };
      }
    } catch {
      /* fallback to local */
    }
  }
  return { text: improveLocal(input), mode: 'local', providerUsed: 'Local Heuristics' };
}
