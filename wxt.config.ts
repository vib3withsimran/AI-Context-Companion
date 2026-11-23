import { defineConfig } from 'wxt';
import { MATCHES } from './lib/providers';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'AI Context Companion',
    description: 'Never lose your AI workflow. Improve prompts, track usage, hand off context across AI tools.',
    permissions: ['storage', 'unlimitedStorage', 'activeTab', 'clipboardWrite', 'alarms', 'cookies'],
    host_permissions: [
      ...MATCHES,
      'https://api.groq.com/*',
      'https://generativelanguage.googleapis.com/*',
      'https://api.openai.com/*',
      'https://api.anthropic.com/*',
      'https://*.supabase.co/*',
      'https://us.i.posthog.com/*',
    ],
    commands: {
      'capture-handoff': {
        suggested_key: {
          default: 'Alt+H',
          mac: 'Command+Shift+H',
        },
        description: 'Capture active conversation for context handoff',
      },
    },
  },
});
