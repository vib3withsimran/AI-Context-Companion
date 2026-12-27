import { describe, it, expect } from 'vitest';
import {
  decodeProto,
  describeProtoShape,
  extractTimelineLimits,
  frameMayHaveWindowLabel,
  takeConnectFrames,
  timelineLimitsToReadings,
} from '@/lib/stream-proto';

// ---- tiny protobuf encoder used only to build synthetic frames ----
const bytes = (...n: number[]) => Uint8Array.from(n);
const cat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const varint = (n: number) => {
  const out: number[] = [];
  let v = n;
  while (v >= 128) { out.push((v % 128) | 128); v = Math.floor(v / 128); }
  out.push(v);
  return Uint8Array.from(out);
};
const tag = (num: number, wt: number) => varint(num * 8 + wt);
const fVarint = (num: number, n: number) => cat(tag(num, 0), varint(n));
const fDouble = (num: number, x: number) => {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0, x, true);
  return cat(tag(num, 1), b);
};
const fBytes = (num: number, payload: Uint8Array) => cat(tag(num, 2), varint(payload.length), payload);
const fStr = (num: number, s: string) => fBytes(num, new TextEncoder().encode(s));
const frame = (payload: Uint8Array, flags = 0) => {
  const h = new Uint8Array(5);
  h[0] = flags;
  new DataView(h.buffer).setUint32(1, payload.length, false);
  return cat(h, payload);
};

const NOW = 1_800_000_000_000;
const sec = (ms: number) => Math.floor(ms / 1000);
const HOUR = 3_600_000;

describe('Connect framing', () => {
  const stream = cat(frame(bytes(1, 2, 3)), frame(bytes(4, 5), 2));
  const cuts = Array.from({ length: stream.length + 1 }, (_, i) => i);

  it.each(cuts)('reconstructs both frames at byte offset %i', (cut) => {
    const first = takeConnectFrames(stream.subarray(0, cut));
    const second = takeConnectFrames(cat(first.rest, stream.subarray(cut)));
    expect(first.error).toBeUndefined();
    expect(second.error).toBeUndefined();
    expect([...first.frames, ...second.frames]).toEqual([
      { flags: 0, payload: bytes(1, 2, 3) },
      { flags: 2, payload: bytes(4, 5) },
    ]);
    expect(second.rest).toHaveLength(0);
  });

  it('emits an empty frame and continues at the next header', () => {
    expect(takeConnectFrames(cat(frame(bytes()), frame(bytes(7), 2)))).toEqual({
      frames: [{ flags: 0, payload: bytes() }, { flags: 2, payload: bytes(7) }],
      rest: bytes(),
    });
  });

  it('retains the final header and partial payload until the last byte arrives', () => {
    const partial = takeConnectFrames(stream.subarray(0, -1));
    expect(partial.frames).toEqual([{ flags: 0, payload: bytes(1, 2, 3) }]);
    expect(partial.rest).toEqual(frame(bytes(4, 5), 2).subarray(0, -1));
    expect(takeConnectFrames(cat(partial.rest, stream.subarray(-1)))).toEqual({
      frames: [{ flags: 2, payload: bytes(4, 5) }],
      rest: bytes(),
    });
  });

  it('splits a stream into frames and keeps incomplete data for the next chunk', () => {
    const f1 = frame(bytes(1, 2, 3));
    const f2 = frame(bytes(9, 9));
    const all = cat(f1, f2);
    const first = takeConnectFrames(all.subarray(0, f1.length + 4)); // second frame cut in the middle
    expect(first.frames.length).toBe(1);
    const second = takeConnectFrames(cat(first.rest, all.subarray(f1.length + 4)));
    expect(second.frames.length).toBe(1);
    expect(second.frames[0].payload.length).toBe(2);
  });
  it('rejects data that is not Connect framing instead of misreading it', () => {
    expect(takeConnectFrames(bytes(0xff, 0, 0, 0, 3, 1, 2, 3)).error).toBe('not connect framing');
  });
  it('reports compressed and trailer flags without decoding them', () => {
    const r = takeConnectFrames(cat(frame(bytes(1), 1), frame(bytes(2), 2)));
    expect(r.frames.map((f) => f.flags)).toEqual([1, 2]);
  });
});

describe('Timeline limit extraction (layout is a guess; the decoder does not depend on field numbers)', () => {
  it('reads both windows from map-entry style messages (label + nested window message)', () => {
    const win = (u: number, resetMs: number) => cat(fDouble(1, u), fVarint(2, sec(resetMs)));
    const entry = (label: string, u: number, resetMs: number) => fBytes(7, cat(fStr(1, label), fBytes(2, win(u, resetMs))));
    const payload = fBytes(3, cat(entry('5h', 0.42, NOW + 2 * HOUR), entry('7d', 0.18, NOW + 90 * HOUR)));
    const fields = decodeProto(payload)!;
    const limits = extractTimelineLimits(fields, NOW);
    const by = Object.fromEntries(limits.map((l) => [l.window, l]));
    expect(limits.length).toBe(2);
    expect(by['5h'].utilization).toBe(0.42);
    expect(by['5h'].resetsAtMs).toBe(sec(NOW + 2 * HOUR) * 1000);
    expect(by['7d'].utilization).toBe(0.18);
    const readings = timelineLimitsToReadings(limits, 'org', NOW);
    expect(readings.find((r) => r.bucketId === 'five_hour')!.pct).toBe(42);
    expect(readings.find((r) => r.bucketId === 'seven_day')!.pct).toBe(18);
    expect(readings[0].source).toBe('stream');
  });

  it('reads flat messages where the label and its values are siblings', () => {
    const payload = cat(fStr(1, '5h'), fDouble(2, 0.5), fVarint(3, sec(NOW + HOUR)));
    const limits = extractTimelineLimits(decodeProto(payload)!, NOW);
    expect(limits.length).toBe(1);
    expect(limits[0].utilization).toBe(0.5);
  });

  it('treats a missing utilization as 0% (protobuf omits zero) but still requires a plausible reset', () => {
    const ok = extractTimelineLimits(decodeProto(cat(fStr(1, '7d'), fVarint(2, sec(NOW + HOUR))))!, NOW);
    expect(ok[0].utilization).toBe(0);
    const noReset = extractTimelineLimits(decodeProto(cat(fStr(1, '7d'), fDouble(2, 0.3)))!, NOW);
    expect(noReset.length).toBe(0);
  });

  it('ignores implausible reset times and frames that only contain text', () => {
    const stale = cat(fStr(1, '5h'), fDouble(2, 0.4), fVarint(3, sec(NOW - 50 * HOUR)));
    expect(extractTimelineLimits(decodeProto(stale)!, NOW).length).toBe(0);
    const text = fBytes(1, new TextEncoder().encode('the 5h limit is about 0.5 per cent'));
    const fields = decodeProto(text);
    expect(fields === null || extractTimelineLimits(fields, NOW).length === 0).toBe(true);
  });

  it('returns null for bytes that are not a protobuf message', () => {
    expect(decodeProto(bytes(0x07, 0x01, 0x02))).toBeNull(); // wire type 7
  });

  it('diagnostic shape shows structure and numbers but never text', () => {
    const payload = cat(fStr(1, '5h'), fDouble(2, 0.5), fVarint(3, sec(NOW + HOUR)), fStr(4, 'my private prompt'));
    const shape = JSON.stringify(describeProtoShape(decodeProto(payload)!));
    expect(shape).not.toContain('private');
    expect(shape).toContain('"s":"5h"');
    expect(shape).toContain('"f":0.5');
    expect(shape).toContain('varint(10 digits)');
  });
});

describe('Label prefilter (frames without a window label are never decoded)', () => {
  it('finds a length-2 string field 5h or 7d', () => {
    expect(frameMayHaveWindowLabel(cat(fStr(1, '5h'), fDouble(2, 0.5)))).toBe(true);
    expect(frameMayHaveWindowLabel(cat(fVarint(1, 4), fStr(2, '7d')))).toBe(true);
  });
  it('skips ordinary reply frames', () => {
    expect(frameMayHaveWindowLabel(fStr(1, 'Hello, this is a normal reply about 5h of work'))).toBe(false);
    expect(frameMayHaveWindowLabel(new Uint8Array(0))).toBe(false);
  });
});
