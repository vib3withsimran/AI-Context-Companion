import { defineConfig } from 'wxt';
import { MATCHES } from './lib/providers';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'AI Context Companion',
    description: 'Never lose your AI workflow. Improve prompts, track usage, hand off context across AI tools.',
    homepage_url: 'https://ai-context-companion.vercel.app',
    minimum_chrome_version: '127',
    permissions: ['storage', 'activeTab', 'clipboardWrite', 'alarms'],
    // Requested at runtime, only when the user turns on the Claude reply reader or optional Cloud Sync
    optional_permissions: ['scripting'],
    optional_host_permissions: ['https://*.supabase.co/*'],
    host_permissions: [
      ...MATCHES,
      'https://api.groq.com/*',
      'https://generativelanguage.googleapis.com/*',
      'https://api.openai.com/*',
      'https://api.anthropic.com/*',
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
