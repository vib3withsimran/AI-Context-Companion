import { describe, it, expect } from 'vitest';
import {
  SUPPORT_CONFIG,
  SUPPORT_COOLDOWN_MS,
  shouldShowSupportPrompt,
  getActiveSupportUrl,
} from '../lib/support';

describe('support config & 14-day cooldown', () => {
  it('points GITHUB_REPO_URL to the official repository', () => {
    expect(SUPPORT_CONFIG.GITHUB_REPO_URL).toBe(
      'https://github.com/vib3withsimran/AI-Context-Companion'
    );
  });

  it('shows support prompt when never dismissed (0)', () => {
    expect(shouldShowSupportPrompt(0, 1_000_000)).toBe(true);
  });

  it('hides support prompt within 14 days of dismissal', () => {
    const now = 1_700_000_000_000;
    const dismissedRecently = now - (SUPPORT_COOLDOWN_MS - 60_000);
    expect(shouldShowSupportPrompt(dismissedRecently, now)).toBe(false);
  });

  it('shows support prompt again after 14 days have elapsed', () => {
    const now = 1_700_000_000_000;
    const dismissedLongAgo = now - SUPPORT_COOLDOWN_MS - 1;
    expect(shouldShowSupportPrompt(dismissedLongAgo, now)).toBe(true);
  });

  it('falls back to website #support section when donation URLs are empty', () => {
    expect(getActiveSupportUrl()).toBe('https://ai-context-companion.vercel.app/#support');
  });
});
