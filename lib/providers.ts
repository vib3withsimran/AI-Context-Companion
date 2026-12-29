import type { ProviderId } from './types';

export interface ProviderDef { id: ProviderId; name: string; newUrl: string; hosts: string[] }

export const PROVIDERS: Record<ProviderId, ProviderDef> = {
  chatgpt: { id: 'chatgpt', name: 'ChatGPT', newUrl: 'https://chatgpt.com/', hosts: ['chatgpt.com', 'chat.openai.com'] },
  claude: { id: 'claude', name: 'Claude', newUrl: 'https://claude.ai/new', hosts: ['claude.ai'] },
  gemini: { id: 'gemini', name: 'Gemini', newUrl: 'https://gemini.google.com/app', hosts: ['gemini.google.com'] },
  perplexity: { id: 'perplexity', name: 'Perplexity', newUrl: 'https://www.perplexity.ai/', hosts: ['perplexity.ai'] },
  grok: { id: 'grok', name: 'Grok', newUrl: 'https://grok.com/', hosts: ['grok.com'] },
  deepseek: { id: 'deepseek', name: 'DeepSeek', newUrl: 'https://chat.deepseek.com/', hosts: ['chat.deepseek.com'] },
  copilot: { id: 'copilot', name: 'Copilot', newUrl: 'https://copilot.microsoft.com/', hosts: ['copilot.microsoft.com'] },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[];

export const MATCHES = [
  '*://chatgpt.com/*', '*://chat.openai.com/*', '*://claude.ai/*', '*://gemini.google.com/*',
  '*://*.perplexity.ai/*', '*://grok.com/*', '*://chat.deepseek.com/*', '*://copilot.microsoft.com/*',
];

export function detectProvider(hostname: string): ProviderId | null {
  for (const p of PROVIDER_IDS) {
    if (PROVIDERS[p].hosts.some((h) => hostname === h || hostname.endsWith('.' + h))) return p;
  }
  return null;
}

export function conversationTitle(title: string, provider: ProviderId): string {
  const trimmed = title.trim();
  const suffix = /\s+[-|\u2013\u2014]\s+([^|\u2013\u2014-]+)$/.exec(trimmed);
  const site = suffix?.[1].toLowerCase();
  const matches = site === PROVIDERS[provider].name.toLowerCase() ||
    (provider === 'copilot' && site === 'microsoft copilot') ||
    (provider === 'gemini' && site === 'google gemini');
  return (matches && suffix ? trimmed.slice(0, suffix.index).trim() : trimmed) || 'Untitled';
}
