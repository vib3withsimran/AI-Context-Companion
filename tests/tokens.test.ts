import { describe, it, expect } from 'vitest';
import { countTokens, estimateConversationTokens, formatTokenCount } from '@/lib/tokens';

describe('Token Estimator', () => {
  it('estimates prose tokens accurately (~4 chars/token)', () => {
    const text = 'Hello world, this is a test of the token estimator.'; // 52 chars
    const tokens = countTokens(text);
    expect(tokens).toBe(Math.ceil(52 / 4)); // 13 tokens
  });

  it('weights code blocks with higher token density (~3 chars/token)', () => {
    const code = '```typescript\nconst x: number = 42;\nreturn x * 2;\n```';
    const tokens = countTokens(code);
    expect(tokens).toBe(Math.ceil(code.length / 3));
  });

  it('aggregates multi-turn conversation tokens', () => {
    const conversation = [
      { role: 'user' as const, text: 'Can you write a binary search algorithm?' },
      {
        role: 'assistant' as const,
        text: 'Sure! Here it is:\n```python\ndef binary_search(arr, target):\n    pass\n```',
      },
    ];

    const metrics = estimateConversationTokens(conversation);
    expect(metrics.promptTokens).toBeGreaterThan(0);
    expect(metrics.completionTokens).toBeGreaterThan(0);
    expect(metrics.totalTokens).toBe(metrics.promptTokens + metrics.completionTokens);
  });

  it('formats token counts with k/M suffixes correctly', () => {
    expect(formatTokenCount(450)).toBe('450');
    expect(formatTokenCount(1250)).toBe('1.3k');
    expect(formatTokenCount(45000)).toBe('45.0k');
    expect(formatTokenCount(2500000)).toBe('2.5M');
  });
});
