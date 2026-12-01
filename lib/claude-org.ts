/**
 * Claude organization selection.
 *
 * The usage endpoint is scoped to ONE organization. Accounts with several organizations
 * (for example Personal + Team) report different numbers per organization, so picking
 * `orgs[0]` blindly produces a percentage that does not match what claude.ai shows.
 *
 * Preference order:
 *   1. an explicitly preferred id that exists in the list (user pin, then the active org
 *      claude.ai itself is using, then the last org we synced)
 *   2. the only chat-capable organization
 *   3. otherwise the first chat-capable one (flagged ambiguous), then the first one (flagged ambiguous)
 *
 * Only ids and a display label are returned. Nothing else from the response is kept.
 */

export type ClaudePlan = 'Free' | 'Pro' | 'Max' | 'Team' | 'Enterprise';

export interface ClaudeOrg {
  id: string;
  label: string;
  /** null when the organization data gives no clear signal. Never assumed. */
  plan: ClaudePlan | null;
  /** true / false when the response says so, null when the response has no capability info */
  chat: boolean | null;
}

export type OrgPickReason = 'preferred' | 'only' | 'chat_capable' | 'first_fallback' | 'none';

export interface OrgPick {
  id: string | null;
  reason: OrgPickReason;
  /** true when several organizations were plausible and the choice was a guess */
  ambiguous: boolean;
  orgs: ClaudeOrg[];
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/**
 * Derive the plan from the organization object.
 *
 * Field names and values are UNVERIFIED (taken from a secondhand description of another extension), so this reads
 * only values of keys that look like plan metadata (tier, plan, type, billing, subscription, capabilities) and never
 * the organization name, which could contain the word "free" or "pro" by accident.
 * A plan is only returned on a clear signal; otherwise null (unknown), never a default.
 */
export function derivePlan(o: Record<string, unknown>): ClaudePlan | null {
  const tokens: string[] = [];
  for (const [k, v] of Object.entries(o)) {
    if (!/tier|plan|type|billing|subscription|capab/i.test(k)) continue;
    if (typeof v === 'string') tokens.push(v.toLowerCase());
    else if (Array.isArray(v)) for (const x of v) if (typeof x === 'string') tokens.push(x.toLowerCase());
  }
  const has = (re: RegExp) => tokens.some((t) => re.test(t));
  if (has(/enterprise/)) return 'Enterprise';
  if (has(/(^|[^a-z])team([^a-z]|$)/)) return 'Team';
  if (has(/claude_max|(^|[^a-z])max([^a-z]|$)/)) return 'Max';
  if (has(/claude_pro|(^|[^a-z])pro([^a-z]|$)/)) return 'Pro';
  if (has(/free/) || tokens.includes('default_claude_ai') || tokens.includes('default')) return 'Free';
  return null;
}

export function normalizeOrgs(json: unknown): ClaudeOrg[] {
  const list: unknown[] = Array.isArray(json)
    ? json
    : json && typeof json === 'object' && Array.isArray((json as any).organizations)
    ? (json as any).organizations
    : [];
  const out: ClaudeOrg[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const o = raw as Record<string, unknown>;
    const id = str(o.uuid) ?? str(o.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const caps = o.capabilities;
    const chat = Array.isArray(caps) ? caps.some((c) => c === 'chat') : null;
    out.push({ id, label: str(o.name) ?? `Organization ${id.slice(0, 6)}`, chat, plan: derivePlan(o) });
  }
  return out;
}

export function pickClaudeOrg(json: unknown, preferredIds: Array<string | null | undefined> = []): OrgPick {
  const orgs = normalizeOrgs(json);
  if (orgs.length === 0) return { id: null, reason: 'none', ambiguous: false, orgs };

  for (const p of preferredIds) {
    if (p && p !== 'default' && orgs.some((o) => o.id === p)) {
      return { id: p, reason: 'preferred', ambiguous: false, orgs };
    }
  }
  if (orgs.length === 1) return { id: orgs[0].id, reason: 'only', ambiguous: false, orgs };

  const chatOrgs = orgs.filter((o) => o.chat === true);
  if (chatOrgs.length === 1) return { id: chatOrgs[0].id, reason: 'chat_capable', ambiguous: false, orgs };
  if (chatOrgs.length > 1) return { id: chatOrgs[0].id, reason: 'chat_capable', ambiguous: true, orgs };
  return { id: orgs[0].id, reason: 'first_fallback', ambiguous: true, orgs };
}
