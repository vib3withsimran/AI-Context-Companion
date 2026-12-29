import { defineContentScript } from '#imports';
import { MATCHES, detectProvider } from '@/lib/providers';
import { getSettings } from '@/lib/storage';
import { mountFloatingPill } from '@/lib/content/ui';
import { observeConversation } from '@/lib/content/scrape';
import { registerMessages } from '@/lib/content/messaging';

export default defineContentScript({
  matches: MATCHES,
  runAt: 'document_idle',
  main() {
    const provider = detectProvider(location.hostname);
    if (!provider) return;

    // Mount In-Chat Floating Quick-Handoff Pill if enabled in Settings
    getSettings().then((s) => {
      if (s.showFloatingPill !== false) {
        mountFloatingPill(provider);
      }
    });

    observeConversation(provider);
    registerMessages(provider);
  },
});
