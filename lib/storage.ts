import { mutate } from './mutate';
import { browser, storage } from '#imports';
import type { Handoff, Pending, Session, Settings, UsageEvent } from './types';
import type { UsageEngineStorage } from './usage-types';

import { DEFAULT_SETTINGS, normalizeSettings } from './settings';
export { DEFAULT_SETTINGS, normalizeSettings };

export const USAGE_ENGINE_SCHEMA_VERSION = 3;

export const DEFAULT_USAGE_ENGINE: UsageEngineStorage = {
  schemaVersion: USAGE_ENGINE_SCHEMA_VERSION,
  accounts: {},
  activeAccountKey: 'default',
};

export const settingsItem = storage.defineItem<Settings>('local:settings', {
  fallback: DEFAULT_SETTINGS,
  version: 2,
  migrations: { 2: (old: Settings) => normalizeSettings(old) },
});
const legacyEvents = storage.defineItem<UsageEvent[]>('local:events', { fallback: [] });
export const sessionsItem = storage.defineItem<Record<string, Session>>('local:sessions', { fallback: {} });
export const handoffsItem = storage.defineItem<Handoff[]>('local:handoffs', { fallback: [] });
export const pendingItem = storage.defineItem<Pending | null>('local:pending', { fallback: null });
export const warnedItem = storage.defineItem<Record<string, number>>('local:warned', { fallback: {} });
export const usageWasActiveItem = storage.defineItem<Record<string, boolean>>('local:usage_was_active', { fallback: {} });
export const usageEngineItem = storage.defineItem<UsageEngineStorage>('local:usage_engine_v2', {
  fallback: DEFAULT_USAGE_ENGINE,
});

// Only the worker calls this. Importing storage in a popup or tab must never
// start an independent WXT initialization write. An empty events array is a
// completed migration too, so a cleared log never reimports legacy events.
export function mutateEngine(update: (state: UsageEngineStorage) => UsageEngineStorage) {
  return mutate(usageEngineItem, async (state) => {
    if (Array.isArray(state.events)) return update(state);
    const events = await legacyEvents.getValue();
    return update({ ...state, events: Array.isArray(events) ? events : [] });
  }, getUsageEngineState);
}

export const syncItem = storage.defineItem<{ lastAttempt: number; owner?: string }>('local:sync', {
  fallback: { lastAttempt: 0 },
});
export const streamTimeItem = storage.defineItem<number>('local:lastStream', { fallback: 0 });
export const schemaItem = storage.defineItem<unknown>('local:usageSchema', { fallback: null });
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
export interface UpdateBannerState {
  version: string;
  updatedAt: number;
  dismissed: boolean;
}
export const updateBannerItem = storage.defineItem<UpdateBannerState | null>('local:update_banner', { fallback: null });
export const supportBannerDismissedAtItem = storage.defineItem<number>('local:support_banner_dismissed_at', { fallback: 0 });

export async function getSettings(): Promise<Settings> {
  const s = await settingsItem.getValue();
  return normalizeSettings(s);
}

export async function getUsageEngineState(): Promise<UsageEngineStorage> {
  const state = await usageEngineItem.getValue();
  if (!state || typeof state.schemaVersion !== 'number' || state.schemaVersion < USAGE_ENGINE_SCHEMA_VERSION) {
    // v3 changed bucket identity (canonical ids) and stopped inventing local estimates.
    // Old bucket state can contain duplicate or colliding buckets, so rebuild from the next provider reading.
    return {
      ...(state?.events ? { events: state.events } : {}),
      schemaVersion: USAGE_ENGINE_SCHEMA_VERSION,
      accounts: {},
      activeAccountKey: 'default',
    };
  }
  return state;
}

export function updateSettings(change: (settings: Settings) => Settings) {
  return mutate(settingsItem, (raw) => change(normalizeSettings(raw)));
}

export async function queueHandoff(pending: Pending) {
  const result = await browser.runtime.sendMessage({ type: 'QUEUE_HANDOFF', pending });
  if (!result?.ok) throw new Error('Could not store handoff');
}
