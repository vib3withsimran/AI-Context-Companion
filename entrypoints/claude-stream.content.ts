import { defineContentScript } from '#imports';
import { extractStreamUsageFromFrame } from '@/lib/usage-engine';

const MAX_BYTES_PER_RESPONSE = 8 * 1024 * 1024; // 8 MB cap per response

export default defineContentScript({
  matches: ['*://claude.ai/*'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {
    if ((window as any).__aiCcStreamWrapped) return;
    (window as any).__aiCcStreamWrapped = true;

    let enabled = false; // Default OFF until isolated content script confirms user consent
    window.addEventListener('message', (ev) => {
      if (ev.source === window && ev.origin === window.location.origin && ev.data?.source === 'ai-cc-stream-ctrl') {
        enabled = !!ev.data.enabled;
      }
    });

    const origFetch = window.fetch;
    let lastHash = '';

    window.fetch = async function (...args: Parameters<typeof fetch>): Promise<Response> {
      const response = await origFetch.apply(this, args);

      if (!enabled) return response;

      try {
        const reqUrl = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url || '';
        const isCompletion =
          reqUrl.includes('/completion') ||
          (reqUrl.includes('/chat_conversations/') && reqUrl.includes('/retry'));

        if (!isCompletion || !response.ok || !response.body) {
          return response;
        }

        const ct = (response.headers.get('content-type') || '').toLowerCase();
        if (!ct.includes('text/event-stream')) {
          return response;
        }

        // Clone so Claude's UI stream is never blocked or delayed
        const cloned = response.clone();
        (async () => {
          const reader = cloned.body?.getReader();
          if (!reader) return;
          try {
            const decoder = new TextDecoder();
            let buffer = '';
            let bytesRead = 0;
            let currentEvent = '';

            while (bytesRead < MAX_BYTES_PER_RESPONSE) {
              const { done, value } = await reader.read();
              if (done) break;
              bytesRead += value.byteLength;
              buffer += decoder.decode(value, { stream: true });

              const lines = buffer.split('\n');
              buffer = lines.pop() ?? '';

              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) {
                  currentEvent = '';
                  continue;
                }
                if (trimmed.startsWith('event:')) {
                  currentEvent = trimmed.slice(6).trim();
                  continue;
                }
                if (!trimmed.startsWith('data:')) continue;
                const payloadStr = trimmed.slice(5).trim();
                if (!payloadStr || payloadStr === '[DONE]') continue;

                try {
                  const rawFrame = JSON.parse(payloadStr);
                  // If SSE `event: message_limit` was sent, wrap data payload so extractStreamUsageFromFrame recognizes it
                  // even when inner JSON uses `type: 'within_limit' | 'approaching_limit' | 'reached_limit'`
                  const frame =
                    currentEvent === 'message_limit' &&
                    rawFrame &&
                    typeof rawFrame === 'object' &&
                    !Array.isArray(rawFrame) &&
                    rawFrame.type !== 'message_limit'
                      ? rawFrame.message_limit
                        ? { ...rawFrame, type: 'message_limit' }
                        : { type: 'message_limit', message_limit: rawFrame }
                      : rawFrame;

                  // extractStreamUsageFromFrame strictly ignores content_block_delta / text frames
                  const readings = extractStreamUsageFromFrame(frame, 'default', Date.now());
                  if (readings.length > 0) {
                    const hash = readings.map((r) => `${r.bucketId}:${r.pct}:${r.resetsAt ?? ''}`).join('|');
                    if (hash !== lastHash) {
                      lastHash = hash;
                      window.postMessage(
                        { source: 'ai-cc-stream', readings },
                        window.location.origin,
                      );
                    }
                  }
                } catch {
                  /* ignore malformed JSON frame */
                }
              }
            }
          } catch {
            /* ignore stream read errors */
          } finally {
            // Always cancel the cloned reader at cap/exit so memory doesn't buffer
            reader.cancel().catch(() => {});
          }
        })();
      } catch {
        /* never interfere with Claude's fetch */
      }

      return response;
    };
  },
});
