import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildHandoff } from '@/lib/handoff';
import { DEFAULT_CAPSULE_OPTIONS, type CapsuleOptions, type Conversation, type Settings } from '@/lib/types';

type CompleteResult = {
  text: string | null;
  mode: 'ai' | 'local';
  providerUsed: string;
};

const { completeWithSettingsMock } = vi.hoisted(() => ({
  completeWithSettingsMock:
    vi.fn<
      (
        settings: Settings,
        system: string,
        user: string,
        maxTokens?: number,
      ) => Promise<CompleteResult>
    >(),
}));

vi.mock('@/lib/llm', () => ({
  completeWithSettings: completeWithSettingsMock,
}));

const CONVERSATION: Conversation = {
  provider: 'claude',
  title: 'Auth Token Refresh Fix',
  url: 'https://claude.ai/chat/conv-handoff-fallback',
  model: null,
  structured: true,
  messages: [
    {
      role: 'user',
      text: 'How do we prevent concurrent tabs from refreshing the auth token twice?',
    },
    {
      role: 'assistant',
      text: 'We decided to use a shared mutex around the refresh request.\n```ts\nexport const refreshOnce = () => true;\n```',
    },
    {
      role: 'user',
      text: 'Next step: add a regression test covering two simultaneous tabs.',
    },
  ],
};

const OPTIONS: CapsuleOptions = {
  ...DEFAULT_CAPSULE_OPTIONS,
  includeCode: false,
  includeTranscript: true,
};

const aiSettings: Settings = {
  threshold: 0.8,
  llmProvider: 'gemini',
  geminiKey: 'test-key',
  openaiKey: '',
  anthropicKey: '',
  groqKey: '',
  model: 'gemini-2.0-flash',
  analytics: true,
  showFloatingPill: true,
  improvePreset: 'clear',
  limits: {
    chatgpt: { messages: 80, windowHours: 3 },
    claude: { messages: 45, windowHours: 5 },
    gemini: { messages: 100, windowHours: 24 },
    perplexity: { messages: 100, windowHours: 24 },
    grok: { messages: 50, windowHours: 2 },
    deepseek: { messages: 100, windowHours: 24 },
    copilot: { messages: 30, windowHours: 24 },
  },
};

function expectLocalCapsule(text: string) {
  expect(text).toContain('# Context handoff: Auth Token Refresh Fix');
  expect(text).toContain('## Problem / Goal');
  expect(text).toContain('## Full conversation transcript');
  expect(text).toContain('prevent concurrent tabs from refreshing the auth token twice');
  expect(text).not.toContain('## Relevant code');
}

describe('Chat Handoff local fallback', () => {
  beforeEach(() => {
    completeWithSettingsMock.mockReset();
  });

  it('returns a local capsule without calling the provider in local mode', async () => {
    const result = await buildHandoff(
      CONVERSATION,
      { ...aiSettings, llmProvider: 'local' },
      OPTIONS,
    );

    expect(result.mode).toBe('local');
    expect(result.providerUsed).toBe('Local Heuristics');
    expect(result.error).toBeUndefined();
    expectLocalCapsule(result.text);
    expect(completeWithSettingsMock).not.toHaveBeenCalled();
  });

  it('falls back to local heuristics and preserves the error message when the provider rejects', async () => {
    completeWithSettingsMock.mockRejectedValue(new Error('provider unavailable'));

    const result = await buildHandoff(CONVERSATION, aiSettings, OPTIONS);

    expect(result.mode).toBe('local');
    expect(result.providerUsed).toBe('Local Heuristics (API Fallback)');
    expect(result.error).toBe('provider unavailable');
    expectLocalCapsule(result.text);
    expect(completeWithSettingsMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to local heuristics when the provider returns an empty response string', async () => {
    completeWithSettingsMock.mockResolvedValue({
      text: '',
      mode: 'ai',
      providerUsed: 'Gemini',
    });

    const result = await buildHandoff(CONVERSATION, aiSettings, OPTIONS);

    expect(result.mode).toBe('local');
    expect(result.providerUsed).toBe('Local Heuristics');
    expect(result.error).toBeUndefined();
    expectLocalCapsule(result.text);
    expect(completeWithSettingsMock).toHaveBeenCalledTimes(1);
  });

  it('returns the AI response text and provider name when generation succeeds', async () => {
    const aiText =
      '# Context handoff: AI Generated Summary\n\nContinue implementing the mutex regression test.';
    completeWithSettingsMock.mockResolvedValue({
      text: aiText,
      mode: 'ai',
      providerUsed: 'Gemini',
    });

    const result = await buildHandoff(CONVERSATION, aiSettings, OPTIONS);

    expect(result.mode).toBe('ai');
    expect(result.providerUsed).toBe('Gemini');
    expect(result.error).toBeUndefined();
    expect(result.text).toBe(aiText);
    expect(completeWithSettingsMock).toHaveBeenCalledTimes(1);
  });
});
