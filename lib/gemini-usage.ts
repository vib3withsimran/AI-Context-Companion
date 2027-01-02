import { storage } from '#imports';
import type { BucketKind, BucketReading } from './usage-types';

export const GEMINI_USAGE_SCHEMA_VERSION = 1;
export const GEMINI_FRESH_TTL_MS = 5 * 60_000;
export const GEMINI_MAX_RESET_BOUND_MS = 8 * 24 * 3_600_000;

export type GeminiBucketId = 'five_hour' | 'seven_day';
export type GeminiFreshness = 'fresh' | 'stale' | 'expired' | 'unavailable';
export type GeminiUnavailableReason = 'account_switched' | 'account_unidentified' | 'no_usage_windows';

export interface GeminiWindowReading {
  bucketId: GeminiBucketId;
  kind: Extract<BucketKind, 'session' | 'weekly_all'>;
  label: string;
  pct: number;
  rawPct: number;
  resetsAt: number | null;
  resetText: string | null;
  source: 'provider_ui';
  fetchedAt: number;
}

export interface GeminiUsageSnapshot {
  schemaVersion: number;
  accountSlot: string | null;
  windows: Partial<Record<GeminiBucketId, GeminiWindowReading>>;
  planTier: string | null;
  lastSyncAt: number;
  contentFingerprint: string;
  unavailableReason?: GeminiUnavailableReason;
}

export interface GeminiWindowView {
  bucketId: GeminiBucketId;
  kind: Extract<BucketKind, 'session' | 'weekly_all'>;
  label: string;
  status: GeminiFreshness;
  pct: number | null;
  resetsAt: number | null;
  resetText: string | null;
  fetchedAt: number | null;
}

export interface GeminiUsageView {
  accountSlot: string | null;
  planTier: string | null;
  lastSyncAt: number;
  hasData: boolean;
  unavailableReason?: GeminiUnavailableReason;
  windows: {
    five_hour: GeminiWindowView;
    seven_day: GeminiWindowView;
  };
}

export interface GeminiScrapeResult {
  isUsagePage: boolean;
  accountSlot: string | null;
  planTier: string | null;
  windows: GeminiWindowReading[];
}

export interface GeminiMergeInput {
  accountSlot: string | null;
  planTier?: string | null;
  windows: GeminiWindowReading[];
  mode: 'passive' | 'explicit_sync';
}

const DEFAULT_LABELS: Record<GeminiBucketId, { kind: Extract<BucketKind, 'session' | 'weekly_all'>; label: string }> = {
  five_hour: { kind: 'session', label: 'Current usage' },
  seven_day: { kind: 'weekly_all', label: 'Weekly limit' },
};

const USAGE_PATH_RE = /^\/(?:u\/\d+\/)?usage\/?$/i;
const ACCOUNT_PATH_RE = /^\/u\/(\d+)(?:\/|$)/i;
const ACCOUNT_SLOT_RE = /^u:(\d+)$/;
const LIST_ARIA_RE = /usage|limit|window|nutzung|utilisation|uso|utilizzo|使用|사용/i;
const RESET_HINT_RE =
  /resets?|renews?|réinitialis|zurückgesetzt|zurueckgesetzt|se restablece|redefin|ripristin|リセット|重置|重設|초기화/i;
const PERCENT_TOKEN_RE = /(?<![\d.,+\-\u2212])([+\-\u2212]?\d+(?:[.,]\d+)*)\s*%/g;
const TRAILING_USED_RE =
  /^\s*(?:[:\-–—]\s*)?(?:(?:used|utilis[eéè](?:es?|s)?|verwendet|verbraucht|usad[oa]s?|utilizzat[oa]s?)(?=$|[\s.,;:!?()[\]/·•\-–—])|(?:已?使用(?:済み|済|中|量)?|사용(?:됨|함|량)?))/i;
const TRAILING_REMAINING_RE =
  /^\s*(?:[:\-–—]\s*)?(?:(?:remaining|left|restante?s?|verbleibend(?:e[rn]?)?|rimast[oi])(?=$|[\s.,;:!?()[\]/·•\-–—])|(?:残り|剩余|剩餘|남음)(?!\s*\d))/i;
const LEADING_REMAINING_RE =
  /(?:(?:^|[\s.,;:!?()[\]/·•\-–—])(?:remaining|left|restante?s?|verbleibend(?:e[rn]?)?|rimast[oi]|il\s+reste)|(?:残り|剩余|剩餘|남음|남은))\s*(?:[:\-–—]\s*)?$/i;
const LEADING_USED_RE =
  /(?:(?:^|[\s.,;:!?()[\]/·•\-–—])(?:used|utilis[eéè](?:es?|s)?|verwendet|verbraucht|usad[oa]s?|utilizzat[oa]s?)|(?:已?使用(?:済み|済)?|사용(?:됨|함)?))\s*(?:[:\-–—]\s*)?$/i;
const PLAN_TIER_BADGE_RE = /^(?:FREE|PLUS|PRO|ULTRA)$/i;
const SIGNED_IN_SELECTOR = '[data-usage-island-root], a[href*="SignOutOptions"], user-query, model-response';
const CONVERSATION_LINK_EXCLUDE_SELECTOR =
  'user-query, model-response, .user-query-container, .model-response-container, query-content, response-content, message-content, [data-test-id="user-query"], [data-test-id="model-response"]';

const FIVE_HOUR_TERMS = [
  'current usage',
  '5-hour',
  '5 hour',
  'five-hour',
  'five hour',
  'aktuelle nutzung',
  'utilisation actuelle',
  'uso actual',
  'uso atual',
  'utilizzo attuale',
  '現在の使用量',
  '当前使用',
  '目前使用',
  '현재 사용',
];

const WEEKLY_TERMS = [
  'weekly limit',
  'weekly',
  '7-day',
  '7 day',
  'seven-day',
  'seven day',
  'wöchentlich',
  'wochentlich',
  'hebdomadaire',
  'semanal',
  'settimanale',
  '週間',
  '每周',
  '每週',
  '주간',
];

export function createDefaultGeminiUsage(): GeminiUsageSnapshot {
  return {
    schemaVersion: GEMINI_USAGE_SCHEMA_VERSION,
    accountSlot: null,
    windows: {},
    planTier: null,
    lastSyncAt: 0,
    contentFingerprint: '',
  };
}

export const geminiUsageItem = storage.defineItem<GeminiUsageSnapshot>('local:gemini_usage_v1', {
  fallback: createDefaultGeminiUsage(),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeStoredWindow(
  bucketId: GeminiBucketId,
  raw: unknown,
): GeminiWindowReading | undefined {
  if (!isRecord(raw)) return undefined;
  if (typeof raw.pct !== 'number' || !Number.isFinite(raw.pct) || raw.pct < 0 || raw.pct > 100) return undefined;
  if (typeof raw.fetchedAt !== 'number' || !Number.isFinite(raw.fetchedAt) || raw.fetchedAt <= 0) return undefined;
  const meta = DEFAULT_LABELS[bucketId];
  const rawPct =
    typeof raw.rawPct === 'number' && Number.isFinite(raw.rawPct) && raw.rawPct >= 0 && raw.rawPct <= 100
      ? raw.rawPct
      : raw.pct;
  const resetsAt =
    typeof raw.resetsAt === 'number' && Number.isFinite(raw.resetsAt) && raw.resetsAt > 0 ? raw.resetsAt : null;
  const resetText =
    typeof raw.resetText === 'string' && raw.resetText.trim() ? raw.resetText.trim().slice(0, 120) : null;

  return {
    bucketId,
    kind: meta.kind,
    label: meta.label,
    pct: clampPct(Math.round(raw.pct)),
    rawPct,
    resetsAt,
    resetText,
    source: 'provider_ui',
    fetchedAt: raw.fetchedAt,
  };
}

export async function getGeminiUsageState(): Promise<GeminiUsageSnapshot> {
  const state = await geminiUsageItem.getValue();
  if (
    !isRecord(state) ||
    typeof state.schemaVersion !== 'number' ||
    state.schemaVersion !== GEMINI_USAGE_SCHEMA_VERSION ||
    !isRecord(state.windows)
  ) {
    return createDefaultGeminiUsage();
  }

  const windows: Partial<Record<GeminiBucketId, GeminiWindowReading>> = {};
  const fiveHour = sanitizeStoredWindow('five_hour', state.windows.five_hour);
  const sevenDay = sanitizeStoredWindow('seven_day', state.windows.seven_day);
  if (fiveHour) windows.five_hour = fiveHour;
  if (sevenDay) windows.seven_day = sevenDay;

  const reason = state.unavailableReason;
  const unavailableReason: GeminiUnavailableReason | undefined =
    reason === 'account_switched' || reason === 'account_unidentified' || reason === 'no_usage_windows'
      ? reason
      : undefined;

  return {
    schemaVersion: GEMINI_USAGE_SCHEMA_VERSION,
    accountSlot: typeof state.accountSlot === 'string' ? state.accountSlot : null,
    windows,
    planTier: typeof state.planTier === 'string' ? state.planTier : null,
    lastSyncAt: typeof state.lastSyncAt === 'number' && Number.isFinite(state.lastSyncAt) ? state.lastSyncAt : 0,
    contentFingerprint: typeof state.contentFingerprint === 'string' ? state.contentFingerprint : '',
    ...(unavailableReason ? { unavailableReason } : {}),
  };
}

let geminiChain: Promise<unknown> = Promise.resolve();

/** Serialize read-modify-write updates to `local:gemini_usage_v1`. */
export function mutateGeminiUsage(
  fn: (state: GeminiUsageSnapshot) => GeminiUsageSnapshot,
): Promise<GeminiUsageSnapshot> {
  const run = geminiChain.then(async () => {
    const current = await getGeminiUsageState();
    const next = fn(current);
    await geminiUsageItem.setValue(next);
    return next;
  });
  geminiChain = run.catch(() => {});
  return run;
}

function clampPct(val: number): number {
  return Math.min(100, Math.max(0, val));
}

function parseUrlSafe(rawUrl: string): URL | null {
  try {
    return new URL(rawUrl, 'https://gemini.google.com');
  } catch {
    return null;
  }
}

function isGoogleHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'google.com' || host.endsWith('.google.com');
}

function isGeminiHost(hostname: string): boolean {
  return hostname.toLowerCase() === 'gemini.google.com';
}

export function isGeminiUsagePath(pathname: string): boolean {
  return USAGE_PATH_RE.test(pathname);
}

export function geminiUsagePathFor(pathname: string, accountSlot?: string | null): string {
  const slotMatch = typeof accountSlot === 'string' ? accountSlot.match(ACCOUNT_SLOT_RE) : null;
  const pathMatch = pathname.match(ACCOUNT_PATH_RE);
  if (slotMatch) {
    if (pathMatch && pathMatch[1] === slotMatch[1]) {
      return `/u/${slotMatch[1]}/usage`;
    }
    return slotMatch[1] === '0' ? '/usage' : `/u/${slotMatch[1]}/usage`;
  }
  return pathMatch ? `/u/${pathMatch[1]}/usage` : '/usage';
}

export function geminiUsageUrlForSlot(accountSlot?: string | null): string {
  return `https://gemini.google.com${geminiUsagePathFor('/usage', accountSlot)}`;
}

/**
 * Inspect the final URL of a fetched or open Gemini usage response/tab to determine
 * whether it stays on `gemini.google.com`, points to a usage page, and which account slot it represents.
 */
export function resolveGeminiUsageResponse(
  responseUrl: string,
): { isGeminiHost: boolean; isUsagePath: boolean; accountSlot: string | null } | null {
  let parsed: URL;
  try {
    parsed = new URL(responseUrl);
  } catch {
    return null;
  }
  if (!isGeminiHost(parsed.hostname)) {
    return { isGeminiHost: false, isUsagePath: false, accountSlot: null };
  }
  const usagePath = isGeminiUsagePath(parsed.pathname);
  const pathMatch = parsed.pathname.match(ACCOUNT_PATH_RE);
  if (pathMatch) {
    return { isGeminiHost: true, isUsagePath: usagePath, accountSlot: `u:${pathMatch[1]}` };
  }
  const authUser = parsed.searchParams.get('authuser');
  if (authUser && /^\d+$/.test(authUser)) {
    return { isGeminiHost: true, isUsagePath: usagePath, accountSlot: `u:${authUser}` };
  }
  return { isGeminiHost: true, isUsagePath: usagePath, accountSlot: 'u:0' };
}

/** Return the effective account slot for an open Gemini usage tab URL, or `null` if it is not a usage tab. */
export function getGeminiUsageTabSlot(url: string | undefined): string | null {
  if (!url) return null;
  const resolved = resolveGeminiUsageResponse(url);
  return resolved && resolved.isGeminiHost && resolved.isUsagePath ? resolved.accountSlot : null;
}

/**
 * Identify the active Google account slot without reading or storing emails/PII.
 * Returns e.g. `'u:0'`, `'u:1'`, or `null` if the active account cannot be identified.
 */
export function detectGeminiAccountSlot(rawUrl: string, doc?: Document): string | null {
  const parsed = parseUrlSafe(rawUrl);
  if (!parsed || !isGeminiHost(parsed.hostname)) return null;

  const pathMatch = parsed.pathname.match(ACCOUNT_PATH_RE);
  if (pathMatch) return `u:${pathMatch[1]}`;

  const authUser = parsed.searchParams.get('authuser');
  if (authUser && /^\d+$/.test(authUser)) return `u:${authUser}`;

  if (doc) {
    const linkSlots = new Set<string>();
    const links = Array.from(doc.querySelectorAll('a[href]'));
    for (const link of links) {
      if (link.closest(CONVERSATION_LINK_EXCLUDE_SELECTOR)) continue;
      const href = link.getAttribute('href');
      if (!href) continue;
      let target: URL;
      try {
        target = new URL(href, parsed.origin);
      } catch {
        continue;
      }
      const host = target.hostname.toLowerCase();
      if (!isGoogleHost(host) || host === 'accounts.google.com') continue;

      const linkAuthUser = target.searchParams.get('authuser');
      if (linkAuthUser && /^\d+$/.test(linkAuthUser)) {
        linkSlots.add(`u:${linkAuthUser}`);
        continue;
      }

      // Skip Gemini /u/<n>/ links because account switcher menus list other accounts.
      if (isGeminiHost(host)) continue;

      const linkPathMatch = target.pathname.match(ACCOUNT_PATH_RE);
      if (linkPathMatch) {
        linkSlots.add(`u:${linkPathMatch[1]}`);
      }
    }

    if (linkSlots.size === 1) {
      return [...linkSlots][0];
    }

    if (linkSlots.size === 0 && doc.querySelector(SIGNED_IN_SELECTOR)) {
      return 'u:0';
    }
  }

  return null;
}

/** Classify a usage row label into Gemini's 5-hour or weekly bucket. */
export function classifyGeminiUsageLabel(
  text: string,
): { bucketId: GeminiBucketId; kind: Extract<BucketKind, 'session' | 'weekly_all'>; label: string } | null {
  const normalized = text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!normalized) return null;

  if (WEEKLY_TERMS.some((term) => normalized.includes(term))) {
    return { bucketId: 'seven_day', ...DEFAULT_LABELS.seven_day };
  }
  if (FIVE_HOUR_TERMS.some((term) => normalized.includes(term))) {
    return { bucketId: 'five_hour', ...DEFAULT_LABELS.five_hour };
  }
  return null;
}

/**
 * Parse a percentage from row text (supports fullwidth digits/`％`, decimal comma/dot,
 * and explicit remaining/left wording). Returns `null` when no valid 0..100 value exists.
 */
export function parseGeminiPercentage(text: string): { pct: number; rawPct: number } | null {
  const normalized = text.normalize('NFKC');
  PERCENT_TOKEN_RE.lastIndex = 0;
  let fallback: { pct: number; rawPct: number } | null = null;
  let match: RegExpExecArray | null;

  while ((match = PERCENT_TOKEN_RE.exec(normalized))) {
    const rawToken = match[1];
    // Reject multi-separator tokens (e.g. "12.34.5%") and thousands-grouped numbers (e.g. "1,000%").
    if (/[.,].*[.,]/.test(rawToken) || /^[+\-\u2212]?\d+,\d{3}$/.test(rawToken)) continue;
    const raw = Number(rawToken.replace('\u2212', '-').replace(',', '.'));
    if (!Number.isFinite(raw) || raw < 0 || raw > 100) continue;

    // Determine polarity strictly from a qualifier directly attached to this percentage,
    // ignoring row labels (e.g. "現在の使用量 残り 25%") and reset phrases (e.g. "12% 3 hours left").
    const before = normalized.slice(0, match.index);
    const after = normalized.slice(match.index + match[0].length);

    if (TRAILING_USED_RE.test(after)) {
      return { pct: clampPct(Math.round(raw)), rawPct: raw };
    }
    if (TRAILING_REMAINING_RE.test(after)) {
      const used = 100 - raw;
      return { pct: clampPct(Math.round(used)), rawPct: used };
    }
    if (LEADING_REMAINING_RE.test(before)) {
      const used = 100 - raw;
      return { pct: clampPct(Math.round(used)), rawPct: used };
    }
    if (LEADING_USED_RE.test(before)) {
      return { pct: clampPct(Math.round(raw)), rawPct: raw };
    }
    if (!fallback) {
      fallback = { pct: clampPct(Math.round(raw)), rawPct: raw };
    }
  }

  return fallback;
}

function getSpacedRowText(row: Element): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      const text = node.textContent?.trim();
      if (text) parts.push(text);
      return;
    }
    if (node.nodeType === 1) {
      const el = node as Element;
      if (el.tagName === 'BUTTON') return;
      for (const child of Array.from(el.childNodes)) {
        walk(child);
      }
    }
  };
  walk(row);
  return parts.join(' ');
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function extractResetText(row: Element, fallbackText: string): string | null {
  const candidates = Array.from(row.querySelectorAll('span, p, div'));
  const leafTexts: Array<{ text: string; el: Element }> = [];
  for (const el of candidates) {
    // Prefer leaf-ish elements so wrapper containers with combined text don't win.
    if (el.querySelector('span, p, div')) continue;
    if (el.closest('button, strong')) continue;
    const text = normalizeWhitespace(el.textContent || '');
    if (!text || text.includes('%') || text.includes('％') || text.length > 120) continue;
    if (RESET_HINT_RE.test(text)) return text;
    leafTexts.push({ text, el });
  }

  const lines = fallbackText
    .split(/\r?\n/)
    .map(normalizeWhitespace)
    .filter((line) => line && !line.includes('%') && !line.includes('％') && line.length <= 120);
  const keywordLine = lines.find((line) => RESET_HINT_RE.test(line));
  if (keywordLine) return keywordLine;

  // Locale-agnostic fallback: a secondary leaf span/p containing digits (time/date) without %.
  const secondary = leafTexts.find(
    ({ text, el }) => (el.tagName === 'SPAN' || el.tagName === 'P') && /\d/.test(text),
  );
  return secondary?.text ?? null;
}

function extractPlanTier(root: Element): string | null {
  const candidates = Array.from(root.querySelectorAll('span, div, p, strong'));
  for (const el of candidates) {
    if (el.children.length > 0) continue;
    const text = normalizeWhitespace(el.textContent || '');
    if (PLAN_TIER_BADGE_RE.test(text)) return text.toUpperCase();
  }
  return null;
}

function hasPercentSign(text: string): boolean {
  return text.includes('%') || text.includes('％');
}

function findUsageRows(root: Element): Element[] {
  const lists = Array.from(root.querySelectorAll('[role="list"], ul, ol'));
  for (const list of lists) {
    const ariaLabel = list.getAttribute('aria-label') || '';
    const items = Array.from(list.querySelectorAll(':scope > [role="listitem"], :scope > li'));
    if (LIST_ARIA_RE.test(ariaLabel) && items.length > 0) {
      return items;
    }
  }

  for (const list of lists) {
    const items = Array.from(list.querySelectorAll(':scope > [role="listitem"], :scope > li'));
    if (items.some((item) => hasPercentSign(item.textContent || ''))) {
      return items;
    }
  }

  const directItems = Array.from(root.querySelectorAll('[role="listitem"], li')).filter((item) =>
    hasPercentSign(item.textContent || ''),
  );
  if (directItems.length > 0) return directItems;

  const progressBars = Array.from(root.querySelectorAll('[role="progressbar"]'));
  if (progressBars.length > 0) {
    return progressBars.map((bar) => {
      let best: Element = bar;
      let cur = bar.parentElement;
      for (let depth = 0; cur && cur !== root && depth < 6; depth++, cur = cur.parentElement) {
        if (cur.querySelectorAll('[role="progressbar"]').length !== 1) break;
        best = cur;
      }
      return best;
    });
  }

  return [];
}

function readAriaProgressPct(row: Element): { pct: number; rawPct: number } | null {
  const bar = row.getAttribute('role') === 'progressbar' ? row : row.querySelector('[role="progressbar"]');
  if (!bar || !bar.hasAttribute('aria-valuenow')) return null;

  const now = Number(bar.getAttribute('aria-valuenow'));
  const min = Number(bar.getAttribute('aria-valuemin') ?? 0);
  const max = Number(bar.getAttribute('aria-valuemax') ?? 100);
  if (!Number.isFinite(now) || !Number.isFinite(min) || !Number.isFinite(max) || max <= min) return null;

  const rawPct = ((now - min) / (max - min)) * 100;
  if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 100) return null;
  return { pct: clampPct(Math.round(rawPct)), rawPct };
}

/**
 * Passive DOM reader for `https://gemini.google.com/usage` (and `/u/<n>/usage`).
 * Uses semantic structure rather than hashed CSS classes or `[role="progressbar"]`.
 */
export function scrapeGeminiUsagePage(
  doc: Document = document,
  locationUrl: string = typeof location !== 'undefined' ? location.href : 'https://gemini.google.com/',
  fetchedAt: number = Date.now(),
): GeminiScrapeResult {
  const parsed = parseUrlSafe(locationUrl);
  const accountSlot = detectGeminiAccountSlot(locationUrl, doc);
  if (!parsed || !isGeminiHost(parsed.hostname) || !isGeminiUsagePath(parsed.pathname)) {
    return { isUsagePage: false, accountSlot, planTier: null, windows: [] };
  }

  const root = doc.querySelector('[data-usage-island-root]') ?? doc.querySelector('main') ?? doc.body;
  if (!root) {
    return { isUsagePage: true, accountSlot, planTier: null, windows: [] };
  }

  const planTier = extractPlanTier(root);
  const rows = findUsageRows(root);
  const seen = new Set<GeminiBucketId>();
  const windows: GeminiWindowReading[] = [];

  for (const row of rows) {
    const rawText = row.textContent || '';
    const spacedText = getSpacedRowText(row);
    const bucket = classifyGeminiUsageLabel(spacedText || rawText);
    if (!bucket || seen.has(bucket.bucketId)) continue;

    // Prefer explicit `%` text (matches Gemini's live UI), fall back to ARIA progressbar values if present.
    const parsedPct = parseGeminiPercentage(spacedText || rawText) ?? readAriaProgressPct(row);
    if (!parsedPct) continue;

    const resetText = extractResetText(row, rawText);
    seen.add(bucket.bucketId);
    windows.push({
      bucketId: bucket.bucketId,
      kind: bucket.kind,
      label: bucket.label,
      pct: parsedPct.pct,
      rawPct: parsedPct.rawPct,
      resetsAt: null, // Never parse ambiguous localized UI reset text into epoch ms.
      resetText,
      source: 'provider_ui',
      fetchedAt,
    });
  }

  return { isUsagePage: true, accountSlot, planTier, windows };
}

/**
 * Parse an ISO-8601 timestamp carrying an explicit `Z` or `±HH:MM` offset (or epoch ms)
 * inside `[now - 60s, now + 8d]`. Rejects ambiguous unzoned local strings.
 */
export function parseIsoResetTimestamp(val: unknown, now: number = Date.now()): number | null {
  const inRange = (ms: number) => Number.isFinite(ms) && ms > now - 60_000 && ms <= now + GEMINI_MAX_RESET_BOUND_MS;
  if (typeof val === 'number') {
    return inRange(val) ? val : null;
  }
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) return null;
  const ms = Date.parse(trimmed);
  return inRange(ms) ? ms : null;
}

const POOL_MAP: Record<string, GeminiBucketId> = {
  GXU_FIVE_HOURLY: 'five_hour',
  GXU_WEEKLY: 'seven_day',
};

function normalizePlanTier(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed && trimmed.length <= 32 ? trimmed : null;
}

function getNestedRecord(root: Record<string, unknown>, path: string[]): Record<string, unknown> | null {
  let current: unknown = root;
  for (const key of path) {
    if (!isRecord(current)) return null;
    current = current[key];
  }
  return isRecord(current) ? current : null;
}

/**
 * Parse Gemini's structured `getUsageInfo` payload (either unwrapped or nested under
 * `data.viewer.if_can_see_usage_limits.rpcs.getUsageInfo`).
 */
export function parseGeminiUsagePayload(
  raw: unknown,
  fetchedAt: number = Date.now(),
): { planTier: string | null; windows: GeminiWindowReading[] } {
  if (!isRecord(raw)) {
    return { planTier: null, windows: [] };
  }

  const info =
    getNestedRecord(raw, ['data', 'viewer', 'if_can_see_usage_limits', 'rpcs', 'getUsageInfo']) ?? raw;
  if (!Array.isArray(info.pools)) {
    return { planTier: null, windows: [] };
  }

  const planTier = normalizePlanTier(info.subscriptionTier);
  const seen = new Set<GeminiBucketId>();
  const windows: GeminiWindowReading[] = [];

  for (const pool of info.pools) {
    if (!isRecord(pool)) continue;
    const bucketId = POOL_MAP[String(pool.poolType ?? '')];
    if (!bucketId || seen.has(bucketId)) continue;

    const fraction = pool.percentageUsed;
    if (typeof fraction !== 'number' || !Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
      continue;
    }

    const gxu = isRecord(pool.gxu) ? pool.gxu : null;
    const rawPct = fraction * 100;
    const resetsAt = parseIsoResetTimestamp(gxu?.windowRefreshesAt, fetchedAt);
    const meta = DEFAULT_LABELS[bucketId];
    seen.add(bucketId);
    windows.push({
      bucketId,
      kind: meta.kind,
      label: meta.label,
      pct: clampPct(Math.round(rawPct)),
      rawPct,
      resetsAt,
      resetText: null,
      source: 'provider_ui',
      fetchedAt,
    });
  }

  return { planTier, windows };
}

function unescapeJsonFragment(text: string): string {
  return text.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

function readBalancedObject(text: string, startBrace: number, maxSpan: number): string | null {
  const limit = Math.min(text.length, startBrace + maxSpan);
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = startBrace; i < limit; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return text.slice(startBrace, i + 1);
    }
  }

  return null;
}

function parsePoolObjectAt(
  html: string,
  tokenIdx: number,
  poolType: string,
  bucketId: GeminiBucketId,
  fetchedAt: number,
): GeminiWindowReading | null {
  const startMin = Math.max(0, tokenIdx - 500);
  const rawWindow = html.slice(startMin, Math.min(html.length, tokenIdx + 1500));
  const escaped = rawWindow.includes(`\\"${poolType}\\"`);
  const text = escaped ? unescapeJsonFragment(rawWindow) : rawWindow;
  const relIdx = text.indexOf(`"${poolType}"`);
  if (relIdx === -1) return null;

  let depth = 0;
  for (let i = relIdx - 1; i >= 0; i--) {
    const ch = text[i];
    if (ch === '}') {
      depth++;
    } else if (ch === '{') {
      if (depth === 0) {
        const candidate = readBalancedObject(text, i, 2000);
        if (!candidate) continue;
        try {
          const parsed: unknown = JSON.parse(candidate);
          if (!isRecord(parsed) || parsed.poolType !== poolType) continue;
          const fraction = parsed.percentageUsed;
          if (typeof fraction !== 'number' || !Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
            return null;
          }
          const gxu = isRecord(parsed.gxu) ? parsed.gxu : null;
          const resetsAt = parseIsoResetTimestamp(gxu?.windowRefreshesAt, fetchedAt);
          const rawPct = fraction * 100;
          const meta = DEFAULT_LABELS[bucketId];
          return {
            bucketId,
            kind: meta.kind,
            label: meta.label,
            pct: clampPct(Math.round(rawPct)),
            rawPct,
            resetsAt,
            resetText: null,
            source: 'provider_ui',
            fetchedAt,
          };
        } catch {
          continue;
        }
      } else {
        depth--;
      }
    }
  }

  return null;
}

/**
 * Safely scan SSR HTML from `GET /usage` for embedded `GXU_FIVE_HOURLY` / `GXU_WEEKLY`
 * pool records (plain or backslash-escaped JSON) using balanced JSON object parsing.
 * Never throws on malformed input or bleeds fields across adjacent pools.
 */
export function extractGeminiUsageFromHtml(
  html: string,
  fetchedAt: number = Date.now(),
): { planTier: string | null; windows: GeminiWindowReading[] } {
  if (!html || typeof html !== 'string') {
    return { planTier: null, windows: [] };
  }

  const seen = new Set<GeminiBucketId>();
  const windows: GeminiWindowReading[] = [];
  let planTier: string | null = null;

  for (const [poolType, bucketId] of Object.entries(POOL_MAP)) {
    let searchFrom = 0;
    while (!seen.has(bucketId)) {
      const idx = html.indexOf(poolType, searchFrom);
      if (idx === -1) break;
      searchFrom = idx + poolType.length;

      const reading = parsePoolObjectAt(html, idx, poolType, bucketId, fetchedAt);
      if (reading) {
        seen.add(bucketId);
        windows.push(reading);
        if (!planTier) {
          const tierSlice = html.slice(Math.max(0, idx - 600), Math.min(html.length, idx + 400));
          const normalizedTierSlice = tierSlice.includes('\\"') ? unescapeJsonFragment(tierSlice) : tierSlice;
          const tierMatch = normalizedTierSlice.match(/"subscriptionTier"\s*:\s*"([^"]{1,32})"/);
          if (tierMatch) planTier = normalizePlanTier(tierMatch[1]);
        }
      }
    }
  }

  return { planTier, windows };
}

/** Deterministic fingerprint of window values, independent of relative age text ("Updated 1 min ago"). */
export function fingerprintGeminiWindows(
  windows: GeminiWindowReading[] | Partial<Record<GeminiBucketId, GeminiWindowReading>>,
): string {
  const byId: Partial<Record<GeminiBucketId, GeminiWindowReading>> = Array.isArray(windows)
    ? Object.fromEntries(windows.map((w) => [w.bucketId, w]))
    : windows;

  return (['five_hour', 'seven_day'] as const)
    .map((id) => {
      const w = byId[id];
      return w ? `${id}:${w.pct}:${w.resetsAt ?? ''}:${w.resetText ?? ''}` : `${id}:none`;
    })
    .join('|');
}

/**
 * Clear cached Gemini readings whenever an account switch occurs or the active
 * account cannot be reliably identified.
 */
export function reconcileGeminiAccount(
  state: GeminiUsageSnapshot,
  detectedSlot: string | null,
): GeminiUsageSnapshot {
  if (detectedSlot === null) {
    if (
      state.accountSlot === null &&
      Object.keys(state.windows).length === 0 &&
      state.lastSyncAt === 0 &&
      state.unavailableReason === 'account_unidentified'
    ) {
      return state;
    }
    return {
      ...createDefaultGeminiUsage(),
      unavailableReason: 'account_unidentified',
    };
  }

  if (state.accountSlot !== null && state.accountSlot !== detectedSlot) {
    return {
      ...createDefaultGeminiUsage(),
      accountSlot: detectedSlot,
      unavailableReason: 'account_switched',
    };
  }

  if (state.accountSlot === null) {
    return { ...state, accountSlot: detectedSlot };
  }

  return state;
}

/**
 * Merge newly observed Gemini readings into stored state.
 * - Unidentified accounts clear cached data and reject storage.
 * - Empty window lists record `no_usage_windows` (never `0%`).
 * - Passive updates with an unchanged fingerprint preserve `lastSyncAt` and `fetchedAt`.
 */
export function mergeGeminiUsageSnapshot(
  state: GeminiUsageSnapshot,
  input: GeminiMergeInput,
  now: number = Date.now(),
): GeminiUsageSnapshot {
  const reconciled = reconcileGeminiAccount(state, input.accountSlot);
  if (input.accountSlot === null) return reconciled;

  if (!input.windows.length) {
    return {
      ...createDefaultGeminiUsage(),
      accountSlot: input.accountSlot,
      planTier: input.planTier ?? null,
      unavailableReason: 'no_usage_windows',
    };
  }

  const nextWindows: Partial<Record<GeminiBucketId, GeminiWindowReading>> = {};
  for (const w of input.windows) {
    const meta = DEFAULT_LABELS[w.bucketId];
    if (!meta || typeof w.pct !== 'number' || !Number.isFinite(w.pct)) continue;
    nextWindows[w.bucketId] = {
      bucketId: w.bucketId,
      kind: meta.kind,
      label: meta.label,
      pct: clampPct(Math.round(w.pct)),
      rawPct: typeof w.rawPct === 'number' && Number.isFinite(w.rawPct) ? clampPct(w.rawPct) : clampPct(w.pct),
      resetsAt: typeof w.resetsAt === 'number' && Number.isFinite(w.resetsAt) ? w.resetsAt : null,
      resetText: typeof w.resetText === 'string' && w.resetText.trim() ? w.resetText.trim().slice(0, 120) : null,
      source: 'provider_ui',
      fetchedAt: now,
    };
  }

  const validList = Object.values(nextWindows).filter((w): w is GeminiWindowReading => !!w);
  if (!validList.length) {
    return {
      ...createDefaultGeminiUsage(),
      accountSlot: input.accountSlot,
      planTier: input.planTier ?? null,
      unavailableReason: 'no_usage_windows',
    };
  }

  const nextFingerprint = fingerprintGeminiWindows(nextWindows);
  const hadData = Object.keys(reconciled.windows).length > 0;
  if (
    input.mode === 'passive' &&
    reconciled.accountSlot === input.accountSlot &&
    reconciled.contentFingerprint === nextFingerprint &&
    hadData
  ) {
    return reconciled;
  }

  return {
    schemaVersion: GEMINI_USAGE_SCHEMA_VERSION,
    accountSlot: input.accountSlot,
    windows: nextWindows,
    planTier: input.planTier ?? reconciled.planTier ?? null,
    lastSyncAt: now,
    contentFingerprint: nextFingerprint,
  };
}

/** Validate untrusted runtime message window payloads before mutating storage. */
export function sanitizeGeminiWindows(raw: unknown, now: number = Date.now()): GeminiWindowReading[] {
  if (!Array.isArray(raw)) return [];
  const out: GeminiWindowReading[] = [];
  const seen = new Set<GeminiBucketId>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const bucketId = obj.bucketId;
    if (bucketId !== 'five_hour' && bucketId !== 'seven_day') continue;
    if (seen.has(bucketId)) continue;
    if (typeof obj.pct !== 'number' || !Number.isFinite(obj.pct) || obj.pct < 0 || obj.pct > 100) continue;

    const meta = DEFAULT_LABELS[bucketId];
    const rawPct =
      typeof obj.rawPct === 'number' && Number.isFinite(obj.rawPct) && obj.rawPct >= 0 && obj.rawPct <= 100
        ? obj.rawPct
        : obj.pct;
    const resetsAt = parseIsoResetTimestamp(obj.resetsAt, now);
    const resetText =
      typeof obj.resetText === 'string' && obj.resetText.trim() ? obj.resetText.trim().slice(0, 120) : null;

    seen.add(bucketId);
    out.push({
      bucketId,
      kind: meta.kind,
      label: meta.label,
      pct: clampPct(Math.round(obj.pct)),
      rawPct,
      resetsAt,
      resetText,
      source: 'provider_ui',
      fetchedAt: now,
    });
  }

  return out;
}

function buildWindowView(bucketId: GeminiBucketId, reading: GeminiWindowReading | undefined, now: number): GeminiWindowView {
  const meta = DEFAULT_LABELS[bucketId];
  if (!reading) {
    return {
      bucketId,
      kind: meta.kind,
      label: meta.label,
      status: 'unavailable',
      pct: null,
      resetsAt: null,
      resetText: null,
      fetchedAt: null,
    };
  }

  if (reading.resetsAt !== null && now >= reading.resetsAt) {
    return {
      bucketId,
      kind: meta.kind,
      label: meta.label,
      status: 'expired',
      pct: null,
      resetsAt: reading.resetsAt,
      resetText: reading.resetText,
      fetchedAt: reading.fetchedAt,
    };
  }

  const status: GeminiFreshness = now - reading.fetchedAt >= GEMINI_FRESH_TTL_MS ? 'stale' : 'fresh';
  return {
    bucketId,
    kind: meta.kind,
    label: meta.label,
    status,
    pct: reading.pct,
    resetsAt: reading.resetsAt,
    resetText: reading.resetText,
    fetchedAt: reading.fetchedAt,
  };
}

/** Compute UI-ready freshness and reset view for both Gemini usage windows. */
export function computeGeminiUsageView(state: GeminiUsageSnapshot, now: number = Date.now()): GeminiUsageView {
  const fiveHour = buildWindowView('five_hour', state.windows.five_hour, now);
  const sevenDay = buildWindowView('seven_day', state.windows.seven_day, now);
  const hasData = fiveHour.status !== 'unavailable' || sevenDay.status !== 'unavailable';

  return {
    accountSlot: state.accountSlot,
    planTier: state.planTier,
    lastSyncAt: state.lastSyncAt,
    hasData,
    ...(state.unavailableReason ? { unavailableReason: state.unavailableReason } : {}),
    windows: {
      five_hour: fiveHour,
      seven_day: sevenDay,
    },
  };
}

/** Convert stored Gemini readings to the shared `BucketReading` contract. */
export function toGeminiBucketReadings(state: GeminiUsageSnapshot): BucketReading[] {
  const accountKey = state.accountSlot ?? 'default';
  return (['five_hour', 'seven_day'] as const)
    .map((id) => state.windows[id])
    .filter((w): w is GeminiWindowReading => !!w)
    .map((w) => ({
      accountKey,
      bucketId: w.bucketId,
      kind: w.kind,
      label: w.label,
      pct: w.pct,
      rawPct: w.rawPct,
      resetsAt: w.resetsAt,
      source: 'provider_ui' as const,
      fetchedAt: w.fetchedAt,
    }));
}
