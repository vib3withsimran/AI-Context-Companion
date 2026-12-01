import { defineContentScript } from '#imports';
import { describeFrameShape, extractStreamUsageFromFrame } from '@/lib/usage-engine';
import {
  decodeProto,
  describeProtoShape,
  extractTimelineLimits,
  frameMayHaveWindowLabel,
  hasWindowLabel,
  takeConnectFrames,
  timelineLimitsToReadings,
} from '@/lib/stream-proto';

const MAX_BYTES_PER_RESPONSE = 8 * 1024 * 1024; // 8 MB cap per response
const MAX_LINE = 64 * 1024; // a line longer than this is never parsed or kept

// Classic chat completion route. The organization id in the path says which account the limits belong to.
const COMPLETION_PATH = /^\/api\/organizations\/([^/]+)\/chat_conversations\/[^/]+\/(?:retry_)?completion$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default defineContentScript({
  matches: ['*://claude.ai/*'],
  world: 'MAIN',
  runAt: 'document_start',
  // Not in the manifest. The background registers this script at runtime, only after the user opts in
  // and grants the optional `scripting` permission (see syncStreamScript in background.ts).
  registration: 'runtime',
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

    const SAFE_NAME = /^[a-z0-9_.-]{1,40}$/i;
    const LIMITISH = /limit|rate|quota|window|utiliz/i;
    // Newer unified chat route (Connect + Protobuf). Layout is UNVERIFIED, see lib/stream-proto.ts
    const TIMELINE_PATH = /^\/claudeai-rpc\/.*StreamTimeline$/;

    // IDs in paths are replaced so diagnostics never contain conversation or organization ids
    const pathShape = (u: string) => {
      try {
        return new URL(u, window.location.origin).pathname
          .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
          .replace(/[A-Za-z0-9_-]{24,}/g, ':id')
          .slice(0, 120);
      } catch {
        return '';
      }
    };
    const postDiag = (diag: Record<string, unknown>) =>
      window.postMessage({ source: 'ai-cc-stream-diag', diag }, window.location.origin);

    // Which Claude routes does this page actually use? (method + id-free path + content type, names only)
    const seenRequests = new Set<string>();
    let requestTimer: ReturnType<typeof setTimeout> | null = null;
    const noteRequest = (method: string, path: string, ct: string) => {
      if (!(path.startsWith('/api/') || path.startsWith('/claudeai-rpc/'))) return;
      const key = `${method.toUpperCase()} ${path} [${ct.split(';')[0].trim().replace(/[^a-z0-9+./-]/gi, '')}]`.slice(0, 160);
      if (seenRequests.has(key) || seenRequests.size >= 30) return;
      seenRequests.add(key);
      if (requestTimer) clearTimeout(requestTimer);
      requestTimer = setTimeout(() => postDiag({ requests: Array.from(seenRequests) }), 1500);
    };

    const publish = (readings: ReturnType<typeof extractStreamUsageFromFrame>, orgId: string | null = null) => {
      const hash = `${orgId ?? ''}|` + readings.map((r) => `${r.bucketId}:${r.pct}:${r.resetsAt ?? ''}`).join('|');
      if (hash === lastHash) return;
      lastHash = hash;
      window.postMessage({ source: 'ai-cc-stream', readings, orgId }, window.location.origin);
    };

    const readSse = async (cloned: Response, path: string, orgId: string | null) => {
      const reader = cloned.body?.getReader();
      if (!reader) return;
      const eventTypes = new Set<string>();
      const frames: Array<{ event: string; type: string; matched: boolean; shape: unknown }> = [];
      let matchedReadings = 0;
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
          // Never accumulate a long partial line: that is reply text, not a limit event
          if (buffer.length > MAX_LINE) buffer = '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) {
              currentEvent = '';
              continue;
            }
            if (trimmed.startsWith('event:')) {
              currentEvent = trimmed.slice(6).trim();
              if (SAFE_NAME.test(currentEvent) && eventTypes.size < 25) eventTypes.add(currentEvent);
              continue;
            }
            if (!trimmed.startsWith('data:')) continue;

            // PRIVACY BOUNDARY: only a short data line that belongs to a limit event, or that names
            // `message_limit`, is ever parsed. Reply text lines are skipped without being parsed or stored.
            const isLimitEvent = currentEvent === 'message_limit' || LIMITISH.test(currentEvent);
            if (trimmed.length > MAX_LINE || !(isLimitEvent || trimmed.includes('message_limit'))) continue;
            const payloadStr = trimmed.slice(5).trim();
            if (!payloadStr || payloadStr === '[DONE]') continue;

            try {
              const rawFrame = JSON.parse(payloadStr);

              // If SSE `event: message_limit` was sent, wrap data payload so extractStreamUsageFromFrame recognizes it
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

              const readings = extractStreamUsageFromFrame(frame, orgId ?? 'default', Date.now());
              matchedReadings += readings.length;

              // Diagnostics: structure of limit frames only (names and types, never text)
              if (frames.length < 6) {
                frames.push({
                  event: SAFE_NAME.test(currentEvent) ? currentEvent : '',
                  type: typeof rawFrame?.type === 'string' && SAFE_NAME.test(rawFrame.type) ? rawFrame.type : '',
                  matched: readings.length > 0,
                  shape: describeFrameShape(rawFrame),
                });
              }

              if (readings.length > 0) publish(readings, orgId);
            } catch {
              /* ignore malformed JSON frame */
            }
          }
        }
      } catch {
        /* ignore stream read errors */
      } finally {
        reader.cancel().catch(() => {});
        postDiag({ paths: [path], eventTypes: Array.from(eventTypes), frames, matchedReadings });
      }
    };

    const readTimeline = async (cloned: Response, path: string) => {
      const reader = cloned.body?.getReader();
      if (!reader) return;
      const stats = { frames: 0, compressed: 0, decoded: 0, matched: 0 };
      const shapes: Array<{ event: string; type: string; matched: boolean; shape: unknown }> = [];
      try {
        let pending: Uint8Array = new Uint8Array(0);
        let total = 0;
        while (total < MAX_BYTES_PER_RESPONSE) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          const joined = new Uint8Array(pending.length + value.length);
          joined.set(pending, 0);
          joined.set(value, pending.length);
          const taken = takeConnectFrames(joined);
          pending = taken.rest;
          if (taken.error) break;

          for (const fr of taken.frames) {
            stats.frames++;
            if (fr.flags & 1) {
              stats.compressed++; // compressed frames carry reply text and are never decoded
              continue;
            }
            if (fr.flags & 2) continue; // end-of-stream trailer
            // Only frames that contain the label bytes `5h` / `7d` are decoded; every other frame is ignored
            if (!frameMayHaveWindowLabel(fr.payload)) continue;
            const fields = decodeProto(fr.payload);
            if (!fields) continue;
            stats.decoded++;
            const limits = extractTimelineLimits(fields, Date.now());
            if (limits.length > 0) {
              const readings = timelineLimitsToReadings(limits, 'default', Date.now());
              stats.matched += readings.length;
              publish(readings);
            } else if (shapes.length < 2 && hasWindowLabel(fields)) {
              shapes.push({ event: 'timeline', type: '', matched: false, shape: describeProtoShape(fields) });
            }
          }
        }
      } catch {
        /* ignore stream read errors */
      } finally {
        reader.cancel().catch(() => {});
        postDiag({ paths: [path], eventTypes: [], frames: shapes, matchedReadings: stats.matched, timeline: stats });
      }
    };

    window.fetch = async function (...args: Parameters<typeof fetch>): Promise<Response> {
      const response = await origFetch.apply(this, args);

      if (!enabled) return response;

      try {
        const reqUrl = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url || (args[0] as URL)?.toString?.() || '';
        const method = (args[1]?.method || (args[0] as Request)?.method || 'GET') as string;
        const ct = (response.headers.get('content-type') || '').toLowerCase();
        const path = pathShape(reqUrl);
        noteRequest(method, path, ct);
        let rawPath = '';
        try {
          rawPath = new URL(reqUrl, window.location.origin).pathname;
        } catch {
          /* ignore */
        }
        const orgMatch = COMPLETION_PATH.exec(rawPath);
        const orgId = orgMatch && UUID.test(orgMatch[1]) ? orgMatch[1] : null;

        if (!response.ok || !response.body) return response;

        const isTimeline = TIMELINE_PATH.test(path);
        const isSse = ct.includes('text/event-stream') && path.startsWith('/api/');
        if (!isTimeline && !isSse) return response;

        // Clone so Claude's UI stream is never blocked or delayed
        const cloned = response.clone();
        if (isTimeline) void readTimeline(cloned, path);
        else void readSse(cloned, path, orgId);
      } catch {
        /* never interfere with Claude's fetch */
      }

      return response;
    };
  },
});
