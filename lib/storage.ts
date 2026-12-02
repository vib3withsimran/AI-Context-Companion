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
  notificationsEnabled: true,
  claudeEndpointOptIn: false,
  claudeStreamOptIn: false,
  improvePreset: 'clear',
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

export const USAGE_ENGINE_SCHEMA_VERSION = 3;

export const DEFAULT_USAGE_ENGINE: UsageEngineStorage = {
  schemaVersion: USAGE_ENGINE_SCHEMA_VERSION,
  accounts: {},
  activeAccountKey: 'default',
};

export const settingsItem = storage.defineItem<Settings>('local:settings', { fallback: DEFAULT_SETTINGS });
export const eventsItem = storage.defineItem<UsageEvent[]>('local:events', { fallback: [] });
export const sessionsItem = storage.defineItem<Record<string, Session>>('local:sessions', { fallback: {} });
export const handoffsItem = storage.defineItem<Handoff[]>('local:handoffs', { fallback: [] });
export const pendingItem = storage.defineItem<Pending | null>('local:pending', { fallback: null });
export const warnedItem = storage.defineItem<Record<string, number>>('local:warned', { fallback: {} });
export const usageWasActiveItem = storage.defineItem<Record<string, boolean>>('local:usage_was_active', { fallback: {} });
export const distinctIdItem = storage.defineItem<string>('local:distinctId', { fallback: '' });
export const usageEngineItem = storage.defineItem<UsageEngineStorage>('local:usage_engine_v2', { fallback: DEFAULT_USAGE_ENGINE });
export const usageLockItem = storage.defineItem<number>('local:usage_fetch_lock', { fallback: 0 });
export const streamPromptDismissedItem = storage.defineItem<boolean>('local:stream_prompt_dismissed', { fallback: false });
export interface StreamDiag {
  updatedAt: number;
  responses: number;
  matchedReadings: number;
  paths: string[];
  eventTypes: string[];
  frames: Array<{ event: string; type: string; matched: boolean; shape: unknown }>;
  /** Claude routes the page used: method + id-free path + content type (names only) */
  requests: string[];
  /** Counts for the newer Connect/Protobuf reply route */
  timeline: { frames: number; compressed: number; decoded: number; matched: number };
}
export const DEFAULT_STREAM_DIAG: StreamDiag = {
  updatedAt: 0,
  responses: 0,
  matchedReadings: 0,
  paths: [],
  eventTypes: [],
  frames: [],
  requests: [],
  timeline: { frames: 0, compressed: 0, decoded: 0, matched: 0 },
};
export const streamDiagItem = storage.defineItem<StreamDiag>('local:stream_diag', { fallback: DEFAULT_STREAM_DIAG });

export interface StoredClaudeOrg { id: string; label: string; plan?: string | null }
export const claudeOrgsItem = storage.defineItem<StoredClaudeOrg[]>('local:claude_orgs', { fallback: [] });
export const claudeOrgPinnedItem = storage.defineItem<string | null>('local:claude_org_pinned', { fallback: null });
export const userPlanItem = storage.defineItem<'free' | 'pro' | 'team'>('local:user_plan', { fallback: 'free' });
export interface UpdateBannerState {
  version: string;
  updatedAt: number;
  dismissed: boolean;
}
export const updateBannerItem = storage.defineItem<UpdateBannerState | null>('local:update_banner', { fallback: null });
export const accountHintDismissedItem = storage.defineItem<boolean>('local:account_hint_dismissed', { fallback: false });

export async function getSettings(): Promise<Settings> {
  const s = await settingsItem.getValue();
  return { ...DEFAULT_SETTINGS, ...s, limits: { ...DEFAULT_SETTINGS.limits, ...s.limits } };
}

export async function getUsageEngineState(): Promise<UsageEngineStorage> {
  const state = await usageEngineItem.getValue();
  if (!state || typeof state.schemaVersion !== 'number' || state.schemaVersion < USAGE_ENGINE_SCHEMA_VERSION) {
    // v3 changed bucket identity (canonical ids) and stopped inventing local estimates.
    // Old bucket state can contain duplicate or colliding buckets, so rebuild from the next provider reading.
    return {
      schemaVersion: USAGE_ENGINE_SCHEMA_VERSION,
      accounts: {},
      activeAccountKey: 'default',
    };
  }
  return state;
}
