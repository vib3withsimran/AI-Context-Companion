/**
 * Centralized voluntary support & open-source links.
 * Fill in any URL below to automatically enable its button; empty strings stay hidden.
 */
export const SUPPORT_CONFIG = {
  BUY_ME_A_COFFEE_URL: '',
  KOFI_URL: '',
  RAZORPAY_UPI_URL: '',
  GITHUB_SPONSORS_URL: '',
  GITHUB_REPO_URL: 'https://github.com/vib3withsimran/AI-Context-Companion',
  SUPPORT_PAGE_URL: 'https://ai-context-companion.vercel.app/#support',
} as const;

export const SUPPORT_COOLDOWN_MS = 14 * 24 * 3_600_000;

export function shouldShowSupportPrompt(lastDismissedOrShownAt: number, now: number = Date.now()): boolean {
  if (!lastDismissedOrShownAt) return true;
  return now - lastDismissedOrShownAt >= SUPPORT_COOLDOWN_MS;
}

export function getActiveSupportUrl(): string {
  return (
    SUPPORT_CONFIG.BUY_ME_A_COFFEE_URL ||
    SUPPORT_CONFIG.KOFI_URL ||
    SUPPORT_CONFIG.GITHUB_SPONSORS_URL ||
    SUPPORT_CONFIG.RAZORPAY_UPI_URL ||
    SUPPORT_CONFIG.SUPPORT_PAGE_URL
  );
}
