import { storage } from '#imports';
import type { Handoff, Pending, ProviderId, Session, Settings, UsageEvent } from './types';
import type { UsageEngineStorage } from './usage-types';

// Known limits are only ESTIMATES - providers change them often and vary by plan. Users can edit them in Settings.
export const DEFAULT_SETTINGS: Settings = {
  threshold: 0.8,
  llmProvider: 'local',
  geminiKey: '',
  openaiKey: '',
  anthropicKey: '',
  groqKey: '',
  model: 'gemini-2.0-flash',
  analytics: true,
  showFloatingPill: true,
  claudeEndpointOptIn: false,
  claudeStreamOptIn: false,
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

export const DEFAULT_USAGE_ENGINE: UsageEngineStorage = {
  schemaVersion: 2,
  accounts: {},
  activeAccountKey: 'default',
};

export const settingsItem = storage.defineItem<Settings>('local:settings', { fallback: DEFAULT_SETTINGS });
export const eventsItem = storage.defineItem<UsageEvent[]>('local:events', { fallback: [] });
export const sessionsItem = storage.defineItem<Record<string, Session>>('local:sessions', { fallback: {} });
export const handoffsItem = storage.defineItem<Handoff[]>('local:handoffs', { fallback: [] });
export const pendingItem = storage.defineItem<Pending | null>('local:pending', { fallback: null });
export const warnedItem = storage.defineItem<Record<string, number>>('local:warned', { fallback: {} });
export const distinctIdItem = storage.defineItem<string>('local:distinctId', { fallback: '' });
export const usageEngineItem = storage.defineItem<UsageEngineStorage>('local:usage_engine_v2', { fallback: DEFAULT_USAGE_ENGINE });
export const usageLockItem = storage.defineItem<number>('local:usage_fetch_lock', { fallback: 0 });
export const userPlanItem = storage.defineItem<'free' | 'pro' | 'team'>('local:user_plan', { fallback: 'free' });

export async function getSettings(): Promise<Settings> {
  const s = await settingsItem.getValue();
  return { ...DEFAULT_SETTINGS, ...s, limits: { ...DEFAULT_SETTINGS.limits, ...s.limits } };
}

export async function getUsageEngineState(): Promise<UsageEngineStorage> {
  const state = await usageEngineItem.getValue();
  if (!state || typeof state.schemaVersion !== 'number' || state.schemaVersion < 2) {
    // Migrate or initialize cleanly
    return {
      schemaVersion: 2,
      accounts: state?.accounts ?? {},
      activeAccountKey: state?.activeAccountKey ?? 'default',
    };
  }
  return state;
}
