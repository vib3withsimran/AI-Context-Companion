import type { Settings, ProviderId, LLMProvider } from './types';

export const DEFAULT_MODELS = {
  local: '',
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  groq: 'llama-3.3-70b-versatile',
  anthropic: 'claude-haiku-4-5-20251001',
};

// Known limits are only ESTIMATES - providers change them often and vary by plan. Users can edit them in Settings.
export const DEFAULT_SETTINGS: Settings = {
  threshold: 0.8,
  llmProvider: 'local',
  geminiKey: '',
  openaiKey: '',
  anthropicKey: '',
  groqKey: '',
  version: 2,
  models: DEFAULT_MODELS,
  showFloatingPill: true,
  notificationsEnabled: true,
  claudeEndpointOptIn: true,
  claudeStreamOptIn: true,
  improvePreset: 'clear',
  codingMode: false,
  limits: {
    chatgpt: { messages: 80, windowHours: 3 },
    claude: { messages: 45, windowHours: 5 },
    gemini: { messages: 100, windowHours: 24 },
    perplexity: { messages: 100, windowHours: 24 },
    grok: { messages: 50, windowHours: 2 },
    deepseek: { messages: 100, windowHours: 24 },
    copilot: { messages: 30, windowHours: 24 },
  } as Record<ProviderId, { messages: number; windowHours: number }>,
};


export function normalizeSettings(raw: Partial<Settings> & { model?: string; analytics?: boolean }): Settings {
  const { model, analytics: _analytics, ...saved } = raw;
  const models = { ...DEFAULT_MODELS, ...saved.models };
  const provider: LLMProvider = saved.llmProvider ?? 'local';
  if (!saved.version && provider !== 'local' && model?.trim() && !saved.models?.[provider]) {
    models[provider] = model.trim();
  }
  const limits = { ...DEFAULT_SETTINGS.limits };
  for (const id of Object.keys(limits) as ProviderId[]) {
    limits[id] = { ...limits[id], ...saved.limits?.[id] };
  }
  return { ...DEFAULT_SETTINGS, ...saved, version: 2, limits, models };
}
