/**
 * Reading Claude's limit numbers from the newer "unified chat" reply route (Connect + Protobuf).
 *
 * The exact message layout is UNVERIFIED (it comes from a secondhand description of another extension), so this
 * decoder does not depend on field numbers. It decodes the bytes generically and looks for the window labels
 * `5h` / `7d` as strings, then reads the nearest utilization (a double or float between 0 and 1) and a plausible
 * reset instant (a varint holding epoch seconds or milliseconds) next to each label.
 *
 * Only those numbers are ever returned. Compressed frames (which carry reply text) are never decoded.
 */
import { parseResetFlexible } from './usage-engine';
import type { BucketReading } from './usage-types';

export const MAX_FRAME_BYTES = 8 * 1024 * 1024;

export interface ConnectFrame {
  flags: number;
  payload: Uint8Array;
}

/** Split a growing byte buffer into complete Connect envelopes: 1 flag byte + 4 byte big-endian length + payload. */
export function takeConnectFrames(buf: Uint8Array): { frames: ConnectFrame[]; rest: Uint8Array; error?: string } {
  const frames: ConnectFrame[] = [];
  let off = 0;
  while (buf.length - off >= 5) {
    const flags = buf[off];
    // Only bit 0 (compressed) and bit 1 (end of stream) are defined. Anything else means this is not Connect framing.
    if (flags & 0xfc) return { frames, rest: new Uint8Array(0), error: 'not connect framing' };
    const len = buf[off + 1] * 16777216 + (buf[off + 2] << 16) + (buf[off + 3] << 8) + buf[off + 4];
    if (len > MAX_FRAME_BYTES) return { frames, rest: new Uint8Array(0), error: 'frame too large' };
    if (buf.length - off - 5 < len) break;
    frames.push({ flags, payload: buf.subarray(off + 5, off + 5 + len) });
    off += 5 + len;
  }
  return { frames, rest: buf.subarray(off) };
}

export interface PField {
  num: number;
  wt: number;
  /** varint value, or the raw unsigned value of a fixed field */
  v?: number;
  /** value as a double (wire type 1) or float (wire type 5) */
  f?: number;
  /** short printable-ASCII content of a length-delimited field */
  str?: string;
  /** nested message, when the bytes decode as one */
  sub?: PField[];
}

function readVarint(b: Uint8Array, pos: number): { value: number; pos: number } | null {
  let value = 0;
  let mul = 1;
  for (let i = 0; i < 10; i++) {
    if (pos >= b.length) return null;
    const byte = b[pos++];
    value += (byte & 0x7f) * mul;
    if ((byte & 0x80) === 0) return { value, pos };
    mul *= 128;
  }
  return null;
}

function shortAscii(bytes: Uint8Array): string | null {
  if (bytes.length === 0 || bytes.length > 24) return null;
  let s = '';
  for (const c of bytes) {
    if (c < 0x20 || c > 0x7e) return null;
    s += String.fromCharCode(c);
  }
  return s;
}

/** Generic protobuf decoder. Returns null when the bytes are not a plausible message. */
export function decodeProto(b: Uint8Array, depth = 0, budget = { left: 4000 }): PField[] | null {
  const out: PField[] = [];
  let pos = 0;
  while (pos < b.length) {
    if (--budget.left < 0) return null;
    const t = readVarint(b, pos);
    if (!t) return null;
    pos = t.pos;
    const num = Math.floor(t.value / 8);
    const wt = t.value % 8;
    if (num < 1 || num > 536870911) return null;

    if (wt === 0) {
      const v = readVarint(b, pos);
      if (!v) return null;
      pos = v.pos;
      out.push({ num, wt, v: v.value });
    } else if (wt === 1) {
      if (pos + 8 > b.length) return null;
      const dv = new DataView(b.buffer, b.byteOffset + pos, 8);
      out.push({ num, wt, f: dv.getFloat64(0, true), v: dv.getUint32(0, true) + dv.getUint32(4, true) * 4294967296 });
      pos += 8;
    } else if (wt === 5) {
      if (pos + 4 > b.length) return null;
      const dv = new DataView(b.buffer, b.byteOffset + pos, 4);
      out.push({ num, wt, f: dv.getFloat32(0, true), v: dv.getUint32(0, true) });
      pos += 4;
    } else if (wt === 2) {
      const l = readVarint(b, pos);
      if (!l) return null;
      pos = l.pos;
      if (l.value > b.length - pos) return null;
      const bytes = b.subarray(pos, pos + l.value);
      pos += l.value;
      const f: PField = { num, wt };
      const s = shortAscii(bytes);
      if (s !== null) f.str = s;
      if (depth < 6 && bytes.length > 0) {
        const sub = decodeProto(bytes, depth + 1, budget);
        if (sub) f.sub = sub;
      }
      out.push(f);
    } else {
      return null; // groups and unknown wire types: not a message we understand
    }
  }
  return out;
}

const LABELS: Record<string, { bucketId: string; kind: 'session' | 'weekly_all'; label: string }> = {
  '5h': { bucketId: 'five_hour', kind: 'session', label: '5-Hour Session' },
  '7d': { bucketId: 'seven_day', kind: 'weekly_all', label: 'Weekly Limit (All Models)' },
};

export interface TimelineLimit {
  window: '5h' | '7d';
  utilization: number;
  resetsAtMs: number;
}

function collectNumbers(fields: PField[], acc: { utils: number[]; resets: number[] }, depth = 0) {
  for (const f of fields) {
    if ((f.wt === 1 || f.wt === 5) && typeof f.f === 'number' && Number.isFinite(f.f) && f.f >= 0 && f.f <= 1) {
      acc.utils.push(f.f);
    }
    if (f.wt === 0 && typeof f.v === 'number' && f.v > 0) acc.resets.push(f.v);
    if (f.sub && depth < 4) collectNumbers(f.sub, acc, depth + 1);
  }
}

function walk(fields: PField[], now: number, found: Map<string, TimelineLimit>, depth = 0) {
  const labelIdx: number[] = [];
  fields.forEach((f, i) => {
    if (f.wt === 2 && f.str && LABELS[f.str]) labelIdx.push(i);
  });
  for (const idx of labelIdx) {
    const label = fields[idx].str as '5h' | '7d';
    if (found.has(label)) continue;
    const next = labelIdx.find((j) => j > idx) ?? fields.length;
    const prev = [...labelIdx].reverse().find((j) => j < idx) ?? -1;
    const afterAcc = { utils: [] as number[], resets: [] as number[] };
    const beforeAcc = { utils: [] as number[], resets: [] as number[] };
    collectNumbers(fields.slice(idx + 1, next), afterAcc);
    collectNumbers(fields.slice(prev + 1, idx), beforeAcc);

    const findReset = (resets: number[]) => {
      for (const r of resets) {
        const parsed = parseResetFlexible(r, now);
        if (parsed !== null) return parsed;
      }
      return null;
    };

    // Values normally follow their label; fall back to the fields before it.
    // When a single label sits between its utilization and reset in protobuf
    // wire order, borrow utilization from the opposite side if no other label
    // owns that side.
    const afterReset = findReset(afterAcc.resets);
    if (afterReset !== null) {
      const utilization = afterAcc.utils.length
        ? afterAcc.utils[0]
        : prev === -1 && beforeAcc.utils.length
        ? beforeAcc.utils[0]
        : 0;
      found.set(label, { window: label, utilization, resetsAtMs: afterReset });
      continue;
    }
    const beforeReset = findReset(beforeAcc.resets);
    if (beforeReset !== null) {
      const utilization = beforeAcc.utils.length
        ? beforeAcc.utils[0]
        : next === fields.length && afterAcc.utils.length
        ? afterAcc.utils[0]
        : 0;
      found.set(label, { window: label, utilization, resetsAtMs: beforeReset });
    }
  }
  if (depth < 6) for (const f of fields) if (f.sub) walk(f.sub, now, found, depth + 1);
}

export function extractTimelineLimits(fields: PField[], now: number = Date.now()): TimelineLimit[] {
  const found = new Map<string, TimelineLimit>();
  walk(fields, now, found);
  return Array.from(found.values());
}

/**
 * Cheap byte check before any decoding: does this frame contain a length-2 string field `5h` or `7d`?
 * Frames without it (almost all reply frames) are never decoded at all.
 */
export function frameMayHaveWindowLabel(p: Uint8Array): boolean {
  for (let i = 0; i + 2 < p.length; i++) {
    if (p[i] === 0x02 && ((p[i + 1] === 0x35 && p[i + 2] === 0x68) || (p[i + 1] === 0x37 && p[i + 2] === 0x64))) {
      return true;
    }
  }
  return false;
}

export function hasWindowLabel(fields: PField[], depth = 0): boolean {
  for (const f of fields) {
    if (f.wt === 2 && f.str && LABELS[f.str]) return true;
    if (f.sub && depth < 6 && hasWindowLabel(f.sub, depth + 1)) return true;
  }
  return false;
}

export function timelineLimitsToReadings(
  limits: TimelineLimit[],
  accountKey: string,
  now: number = Date.now(),
): BucketReading[] {
  return limits.map((l) => {
    const t = LABELS[l.window];
    return {
      accountKey,
      bucketId: t.bucketId,
      kind: t.kind,
      label: t.label,
      pct: Math.min(100, Math.max(0, Math.round(l.utilization * 100))),
      rawPct: l.utilization,
      resetsAt: l.resetsAtMs,
      source: 'stream' as const,
      fetchedAt: now,
    };
  });
}

/**
 * Structure-only description of a decoded frame for diagnostics: field numbers, wire types, the two window labels,
 * doubles between 0 and 1, and whether a varint looks like an epoch instant. Reply text can never appear.
 */
export function describeProtoShape(fields: PField[], depth = 0): unknown[] {
  return fields.slice(0, 40).map((f) => {
    const d: Record<string, unknown> = { n: f.num, w: f.wt };
    if (f.wt === 2 && f.str && LABELS[f.str]) d.s = f.str;
    if ((f.wt === 1 || f.wt === 5) && typeof f.f === 'number' && Number.isFinite(f.f) && f.f >= 0 && f.f <= 1)
      d.f = f.f;
    if (f.wt === 0 && typeof f.v === 'number' && f.v >= 1e9) d.v = `varint(${String(Math.trunc(f.v)).length} digits)`;
    if (f.sub && depth < 4) d.c = describeProtoShape(f.sub, depth + 1);
    return d;
  });
}
