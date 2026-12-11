import { sanitizeSecrets } from '../handoff';

const TYPED_MAP: Array<[RegExp, string]> = [
  [/\[REDACTED_PRIVATE_KEY\]/g, '[REDACTED:private_key]'],
  [/\[REDACTED_(?:ANTHROPIC|OPENAI|GROQ|GOOGLE|STRIPE|AWS)_KEY\]/g, '[REDACTED:api_key]'],
  [/\[REDACTED_(?:GITHUB|GITLAB|SLACK)_TOKEN\]/g, '[REDACTED:token]'],
  [/Bearer \[REDACTED_TOKEN\]/g, 'Bearer [REDACTED:token]'],
  [/\[REDACTED_JWT\]/g, '[REDACTED:jwt]'],
  [/\[REDACTED_PASSWORD\]/g, '[REDACTED:password]'],
  [/\[REDACTED_EMAIL\]/g, '[REDACTED:email]'],
  [/\[REDACTED_SECRET\]/g, '[REDACTED:secret]'],
];

/**
 * Best-effort client-side secret redactor returning typed markers like `[REDACTED:api_key]`.
 */
export function sanitizeCodingSecrets(text: string): { cleanText: string; count: number } {
  const base = sanitizeSecrets(text);
  if (base.count === 0) return base;
  let cleanText = base.cleanText;
  for (const [re, replacement] of TYPED_MAP) {
    cleanText = cleanText.replace(re, replacement);
  }
  return { cleanText, count: base.count };
}
