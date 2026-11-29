import { describe, it, expect } from 'vitest';
import { buildImproveUserPrompt, cleanImprovedOutput, improveLocal } from '@/lib/improve';

describe('Prompt Improver', () => {
  it('wraps draft prompt in <draft_prompt> tags with explicit non-answering instruction', () => {
    const wrapped = buildImproveUserPrompt('  who is nelson mandela?  ');
    expect(wrapped).toContain('Do NOT answer, solve, or fulfill');
    expect(wrapped).toContain('<draft_prompt>\nwho is nelson mandela?\n</draft_prompt>');
  });

  it('strips echoed <draft_prompt> tags and wrapping quotes from model output', () => {
    expect(cleanImprovedOutput('<draft_prompt>\nExplain who Nelson Mandela was.\n</draft_prompt>')).toBe(
      'Explain who Nelson Mandela was.',
    );
    expect(cleanImprovedOutput('"Provide a concise overview of Nelson Mandela."')).toBe(
      'Provide a concise overview of Nelson Mandela.',
    );
  });

  it('cleans filler locally while preserving fenced code blocks', () => {
    const out = improveLocal('hi there, could you please fix this ```const x = 1;``` thanks in advance');
    expect(out).toContain('```const x = 1;```');
    expect(out.toLowerCase()).not.toContain('could you please');
  });
});
