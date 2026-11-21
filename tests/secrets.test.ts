import { describe, it, expect } from 'vitest';
import { sanitizeSecrets } from '@/lib/handoff';

describe('Secret Sanitizer', () => {
  it('redacts OpenAI API keys', () => {
    const input = 'Here is my key: sk-proj-1234567890abcdef1234567890abcdef12345678 please keep safe.';
    const { cleanText, count } = sanitizeSecrets(input);
    expect(count).toBe(1);
    expect(cleanText).toContain('[REDACTED_OPENAI_KEY]');
    expect(cleanText).not.toContain('sk-proj-');
  });

  it('redacts Anthropic API keys', () => {
    const input = 'export ANTHROPIC_API_KEY="sk-ant-api03-abcdef1234567890abcdef1234567890abcdef"';
    const { cleanText, count } = sanitizeSecrets(input);
    expect(count).toBe(1);
    expect(cleanText).toContain('[REDACTED_ANTHROPIC_KEY]');
    expect(cleanText).not.toContain('sk-ant-');
  });

  it('redacts GitHub personal access tokens', () => {
    const input = 'git push https://ghp_abcdefghijklmnopqrstuvwxyz1234567890@github.com/repo.git';
    const { cleanText, count } = sanitizeSecrets(input);
    expect(count).toBe(1);
    expect(cleanText).toContain('[REDACTED_GITHUB_TOKEN]');
    expect(cleanText).not.toContain('ghp_');
  });

  it('redacts Bearer authorization headers', () => {
    const input = 'curl -H "Authorization: Bearer ya29.a0AfH6SMBy1234567890abcdef1234567890" https://api.example.com';
    const { cleanText, count } = sanitizeSecrets(input);
    expect(count).toBe(1);
    expect(cleanText).toContain('Bearer [REDACTED_TOKEN]');
  });

  it('handles multiple distinct secrets in a single prompt block', () => {
    const input = `
      OpenAI: sk-proj-1111222233334444555566667777888899990000
      Anthropic: sk-ant-api03-1111222233334444555566667777888899990000
      GitHub: ghp_111122223333444455556666777788889999
    `;
    const { cleanText, count } = sanitizeSecrets(input);
    expect(count).toBe(3);
    expect(cleanText).not.toContain('sk-proj-');
    expect(cleanText).not.toContain('sk-ant-');
    expect(cleanText).not.toContain('ghp_');
  });
});
