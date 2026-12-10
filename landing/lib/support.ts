export const SUPPORT_CONFIG = {
  BUY_ME_A_COFFEE_URL: '',
  KOFI_URL: '',
  RAZORPAY_UPI_URL: '',
  GITHUB_SPONSORS_URL: '',
  GITHUB_REPO_URL: 'https://github.com/vib3withsimran/AI-Context-Companion',
} as const;

export interface SupportButtonItem {
  id: string;
  label: string;
  url: string;
  variant: 'primary' | 'secondary';
}

export function getVisibleSupportButtons(): SupportButtonItem[] {
  const candidates: SupportButtonItem[] = [
    {
      id: 'bmac',
      label: 'Buy Me a Coffee',
      url: SUPPORT_CONFIG.BUY_ME_A_COFFEE_URL.trim(),
      variant: 'primary',
    },
    {
      id: 'kofi',
      label: 'Support on Ko-fi',
      url: SUPPORT_CONFIG.KOFI_URL.trim(),
      variant: 'secondary',
    },
    {
      id: 'sponsors',
      label: 'GitHub Sponsors',
      url: SUPPORT_CONFIG.GITHUB_SPONSORS_URL.trim(),
      variant: 'secondary',
    },
  ];
  return candidates.filter((item) => item.url.length > 0);
}
