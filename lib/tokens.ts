// Token and cost estimation utility inspired by Gemini usage trackers.
// Provides heuristic token counts (~4 chars/token for English, ~3 for code/symbols)
// and tiered context window calculations.

export interface TokenMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd?: number;
}

/**
 * Estimate tokens for a string using standard GPT/Gemini character heuristic.
 * Code blocks and punctuation have higher density (~3 chars/token),
 * while prose averages ~4 chars/token.
 */
export function countTokens(text: string): number {
  if (!text) return 0;
  
  // Quick count for code blocks (higher token density)
  const codeBlockMatches = text.match(/```[\s\S]*?```/g) || [];
  let codeChars = 0;
  for (const block of codeBlockMatches) {
    codeChars += block.length;
  }
  const proseChars = Math.max(0, text.length - codeChars);

  const proseTokens = Math.ceil(proseChars / 4);
  const codeTokens = Math.ceil(codeChars / 3);

  return proseTokens + codeTokens;
}

export function estimateConversationTokens(messages: Array<{ role: 'user' | 'assistant'; text: string }>): TokenMetrics {
  let promptTokens = 0;
  let completionTokens = 0;

  for (const msg of messages) {
    const count = countTokens(msg.text);
    if (msg.role === 'user') {
      promptTokens += count;
    } else {
      completionTokens += count;
    }
  }

  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
  };
}

export function formatTokenCount(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}k`;
  return `${tokens}`;
}
