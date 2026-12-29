import { browser } from '#imports';
import { updateSettings } from './storage';
import type { Settings } from './types';

/** Is the optional `scripting` permission (needed to register the Claude reply reader) currently granted? */
export async function hasStreamPermission(): Promise<boolean> {
  try {
    return await browser.permissions.contains({ permissions: ['scripting'] });
  } catch {
    return false;
  }
}

/**
 * Turn the Claude reply reader on. Must be called directly from a click handler: the permission prompt needs a user
 * gesture. The opt-in is saved only after the permission is granted, so "on" always means "permission granted".
 */
export async function enableStreamReader(_settings: Settings): Promise<boolean> {
  let granted = false;
  try {
    granted = await browser.permissions.request({ permissions: ['scripting'] });
  } catch {
    granted = false;
  }
  if (granted) await updateSettings((s) => ({ ...s, claudeStreamOptIn: true }));
  return granted;
}

export async function disableStreamReader(_settings: Settings): Promise<void> {
  await updateSettings((s) => ({ ...s, claudeStreamOptIn: false }));
}
