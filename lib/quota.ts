import { formatLocalReset } from './limits';
import { pickClaudeOrg } from './claude-org';
import { parseUsage, redactSchema } from './usage-engine';
import type { LimitWarning } from './types';

async function fetchJsonWithTimeout(url: string, timeoutMs = 10_000): Promise<Response> {
  const ac = new AbortController();
  const id = setTimeout(() => ac.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: ac.signal,
    });
  } finally {
    clearTimeout(id);
  }
}

export async function fetchClaudeUsage(preferences: Array<string | null | undefined>) {
  const orgs = await fetchJsonWithTimeout('https://claude.ai/api/organizations');
  if (!orgs.ok) return { ok: false, status: orgs.status, orgs: undefined } as const;
  const pick = pickClaudeOrg(await orgs.json(), preferences);
  if (!pick.id) return { ok: false, status: 0, orgs: pick.orgs } as const;
  try {
    const response = await fetchJsonWithTimeout(`https://claude.ai/api/organizations/${encodeURIComponent(pick.id)}/usage`);
    if (!response.ok) return { ok: false, status: response.status, orgs: pick.orgs } as const;
    const data = await response.json();
    const parsed = parseUsage(data, pick.id, Date.now());
    return {
      ok: true as const,
      readings: parsed.buckets,
      shape: parsed.shape,
      orgId: pick.id,
      orgs: pick.orgs,
      schemaReport: {
        shape: parsed.shape,
        unknownKeys: parsed.unknownKeys,
        orgSource: pick.reason,
        orgCount: pick.orgs.length,
        orgPick: { reason: pick.reason, ambiguous: pick.ambiguous },
        schema: redactSchema(data),
      },
    };
  } catch {
    // Discovery succeeded even if the usage request timed out or returned invalid JSON.
    return { ok: false, status: 0, orgs: pick.orgs } as const;
  }
}

export function parseChatGPTLimitResponse(data: any): LimitWarning | null {
  if (!data) return null;

  const ml = data?.message_limit ?? data?.limits_progress?.default ?? (data.remaining_message_count != null ? { remaining: data.remaining_message_count, cap: data.message_cap } : null);
  if (ml && (ml.cap || ml.remaining !== undefined)) {
    const { cap, remaining } = ml;
    if (remaining == null) return null;
    if (cap == null && Number.isFinite(remaining) && remaining >= 0) {
      return {
        detected: true, message: `ChatGPT: ${remaining} messages left`, remaining,
        percentage: null, isRealQuota: true, confidence: 'exact_fresh', source: 'api',
      };
    }
    if (!Number.isFinite(cap) || cap <= 0 || !Number.isFinite(remaining) || remaining < 0 || remaining > cap) return null;
    const used = cap - remaining;
    const pct = Math.round((used / cap) * 100);
    return {
      detected: true,
      message: `ChatGPT: ${remaining} messages left of ${cap}`,
      resetsIn: ml.reset_time ? formatLocalReset(ml.reset_time * 1000) : null,
      percentage: pct,
      isRealQuota: true,
      confidence: 'exact_fresh',
      source: 'api',
      remaining,
    };
  }

  const rl = data?.rate_limits;
  if (Array.isArray(rl) && rl.length > 0) {
    const first = rl[0];
    const mw = first?.message_window;
    if (Number.isFinite(mw?.capacity) && mw.capacity > 0 && Number.isFinite(mw.used)) {
      const used = mw.used;
      const cap = mw.capacity;
      if (used < 0 || used > cap) return null;
      const pct = Math.round((used / cap) * 100);
      return {
        detected: true,
        message: `ChatGPT: ${used}/${cap} used (${first?.model_slug ?? 'gpt-4o'})`,
        resetsIn: first?.reset_after_seconds ? formatLocalReset(Date.now() + first.reset_after_seconds * 1000) : null,
        percentage: pct,
        isRealQuota: true,
        confidence: 'exact_fresh',
        source: 'api',
      };
    }
  }

  return null;
}

export async function fetchChatGPTQuota(origin = 'https://chatgpt.com'): Promise<LimitWarning | null> {
  for (const path of [
    '/backend-api/accounts/check/v4-2023-04-27',
    '/backend-api/sentinel/chat-requirements',
    '/backend-api/wham/usage',
  ]) {
    try {
      const r = await fetchJsonWithTimeout(origin + path);
      if (r.ok) {
        const parsed = parseChatGPTLimitResponse(await r.json());
        if (parsed) return parsed;
      }
    } catch { /* try next */ }
  }
  return null;
}
