import { createClient } from '@supabase/supabase-js';
import { browser } from '#imports';
import type { Handoff } from './types';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

const adapter = {
  async getItem(k: string) {
    return ((await browser.storage.local.get(k))[k] as string) ?? null;
  },
  async setItem(k: string, v: string) {
    await browser.storage.local.set({ [k]: v });
  },
  async removeItem(k: string) {
    await browser.storage.local.remove(k);
  },
};

export const supabase =
  url && key
    ? createClient(url, key, {
        auth: { storage: adapter, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      })
    : null;

export async function syncHandoffs(local: Handoff[]): Promise<Handoff[]> {
  if (!supabase) throw new Error('Supabase is not configured');
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in first');
  const rows = local.map((h) => ({
    id: h.id,
    user_id: user.id,
    title: h.title,
    provider: h.provider,
    content: h.content,
    created_at: new Date(h.createdAt).toISOString(),
  }));
  if (rows.length) {
    const { error } = await supabase.from('handoffs').upsert(rows);
    if (error) throw error;
  }
  const { data, error } = await supabase
    .from('handoffs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    title: r.title,
    provider: r.provider,
    content: r.content,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export async function submitFeedback(content: string, userEmail?: string): Promise<{ ok: boolean; message: string }> {
  if (!content.trim()) return { ok: false, message: 'Feedback cannot be empty.' };

  if (supabase) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from('feedback').insert({
        content: content.trim(),
        user_id: user?.id ?? null,
        user_email: userEmail?.trim() || user?.email || null,
      });
      if (error) throw error;
      return { ok: true, message: 'Thank you! Your feedback has been sent to our team.' };
    } catch {
      /* fallback to local storage if network/table error */
    }
  }

  // Fallback: save to local storage
  const stored = ((await browser.storage.local.get('pending_feedback'))['pending_feedback'] as any[]) || [];
  stored.push({ content: content.trim(), userEmail, timestamp: Date.now() });
  await browser.storage.local.set({ pending_feedback: stored });
  return { ok: true, message: 'Feedback recorded locally. Thank you!' };
}
