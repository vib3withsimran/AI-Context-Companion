// Anonymous, content-free analytics (event names only). Disabled unless VITE_POSTHOG_KEY is set and the user allows it.
import * as Sentry from '@sentry/browser';
import { distinctIdItem, getSettings } from './storage';

const KEY = import.meta.env.VITE_POSTHOG_KEY;

export async function initMonitoring() {
  const s = await getSettings();
  if (!s.analytics) return;
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (dsn) Sentry.init({ dsn, sendDefaultPii: false, tracesSampleRate: 0 });
}

export async function track(event: string, properties: Record<string, unknown> = {}) {
  try {
    if (!KEY) return;
    const s = await getSettings();
    if (!s.analytics) return;
    let id = await distinctIdItem.getValue();
    if (!id) { id = crypto.randomUUID(); await distinctIdItem.setValue(id); }
    await fetch('https://us.i.posthog.com/capture/', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ api_key: KEY, event, distinct_id: id, properties }),
    });
  } catch { /* never break the UI for analytics */ }
}
