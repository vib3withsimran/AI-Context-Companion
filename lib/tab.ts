import { browser } from '#imports';
import { detectProvider } from './providers';
import type { ProviderId } from './types';

export async function activeTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab;
}

export async function activeProvider(): Promise<ProviderId | null> {
  const tab = await activeTab();
  try { return tab?.url ? detectProvider(new URL(tab.url).hostname) : null; } catch { return null; }
}

export async function askTab<T = any>(type: string, payload: Record<string, unknown> = {}): Promise<T | null> {
  const tab = await activeTab();
  if (!tab?.id) return null;
  try { return (await browser.tabs.sendMessage(tab.id, { type, ...payload })) as T; } catch { return null; }
}
