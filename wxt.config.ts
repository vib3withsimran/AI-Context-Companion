import { defineConfig } from 'wxt';
import { MATCHES } from './lib/providers';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'AI Context Companion',
    description: 'Never lose your AI workflow. Improve prompts, track usage, hand off context across AI tools.',
    permissions: ['storage', 'unlimitedStorage', 'tabs', 'clipboardWrite', 'alarms'],
    host_permissions: [
      ...MATCHES,
      'https://api.anthropic.com/*',
      'https://*.supabase.co/*',
      'https://us.i.posthog.com/*',
    ],
  },
});
