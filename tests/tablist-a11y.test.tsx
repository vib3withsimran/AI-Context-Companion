import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';

// The popup shell pulls in the wxt runtime and storage backends; #imports is
// aliased to a test stand-in in vitest.config.ts, the rest are mocked here so
// the tablist itself is what is under test.
vi.mock('@/lib/storage', () => {
  const item = (initial: unknown) => ({
    getValue: async () => initial,
    setValue: async () => {},
    watch: () => () => {},
  });
  return {
    settingsItem: item({ claudeStreamOptIn: false }),
    streamPromptDismissedItem: item(false),
    updateBannerItem: item(null),
    DEFAULT_SETTINGS: { claudeStreamOptIn: false },
  };
});

vi.mock('@/lib/stream-permission', () => ({
  enableStreamReader: vi.fn(async () => true),
  hasStreamPermission: vi.fn(async () => true),
}));

vi.mock('@/lib/support', () => ({
  getActiveSupportUrl: () => 'https://example.com/support',
  SUPPORT_CONFIG: { GITHUB_REPO_URL: 'https://github.com/example/repo' },
}));

vi.mock('@/entrypoints/popup/tabs/Improve', () => ({
  default: () => <div id="improve-panel">Improve panel</div>,
}));
vi.mock('@/entrypoints/popup/tabs/Usage', () => ({
  default: () => <div id="usage-panel">Usage panel</div>,
}));
vi.mock('@/entrypoints/popup/tabs/Handoff', () => ({
  default: () => <div id="handoff-panel">Handoff panel</div>,
}));
vi.mock('@/entrypoints/popup/tabs/Settings', () => ({
  default: () => <div id="settings-panel">Settings panel</div>,
}));

import App from '@/entrypoints/popup/App';

let root: Root | null = null;

function renderApp(): HTMLElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(<App />);
  });
  return host;
}

function tabs(host: HTMLElement): HTMLButtonElement[] {
  return [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
}

function selectedTab(host: HTMLElement): HTMLButtonElement | undefined {
  return tabs(host).find((t) => t.getAttribute('aria-selected') === 'true');
}

function pressKey(host: HTMLElement, key: string) {
  const tablist = host.querySelector('[role="tablist"]')!;
  act(() => {
    tablist.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });
}

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.innerHTML = '';
});

describe('popup tablist keyboard navigation', () => {
  it('starts on Improve with only the active tab in the tab order', () => {
    const host = renderApp();
    expect(selectedTab(host)?.textContent).toBe('Improve');
    for (const t of tabs(host)) {
      expect(t.getAttribute('tabindex')).toBe(
        t.getAttribute('aria-selected') === 'true' ? '0' : '-1'
      );
    }
  });

  it('ArrowRight moves selection and focus to the next tab', () => {
    const host = renderApp();
    pressKey(host, 'ArrowRight');
    expect(selectedTab(host)?.textContent).toBe('Usage');
    expect(selectedTab(host)?.getAttribute('tabindex')).toBe('0');
    expect(document.activeElement?.getAttribute('id')).toBe('tab-usage');
  });

  it('ArrowLeft wraps from the first tab to the last', () => {
    const host = renderApp();
    pressKey(host, 'ArrowLeft');
    expect(selectedTab(host)?.textContent).toBe('Settings');
    expect(document.activeElement?.getAttribute('id')).toBe('tab-settings');
  });

  it('Home and End jump to the first and last tab', () => {
    const host = renderApp();
    pressKey(host, 'End');
    expect(selectedTab(host)?.textContent).toBe('Settings');
    pressKey(host, 'Home');
    expect(selectedTab(host)?.textContent).toBe('Improve');
  });

  it('tabs reference their panels with aria-controls and ids', () => {
    const host = renderApp();
    const improve = tabs(host)[0];
    expect(improve.getAttribute('aria-controls')).toBe('tabpanel-improve');
    const panel = host.querySelector('#tabpanel-improve');
    expect(panel?.getAttribute('role')).toBe('tabpanel');
    expect(panel?.getAttribute('aria-labelledby')).toBe('tab-improve');
    expect(improve.getAttribute('id')).toBe('tab-improve');
  });

  it('clicking a tab still selects it', () => {
    const host = renderApp();
    act(() => {
      tabs(host)[2].click();
    });
    expect(selectedTab(host)?.textContent).toBe('Handoff');
  });
});
