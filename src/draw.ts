/**
 * A fair giveaway draw that anyone can re-run, with no server:
 *
 *   1. Lock: the page makes a random seed and shows only its fingerprint, SHA-256 of the seed's 64 hex characters
 *      (the same as `printf %s SEED | sha256sum`). The host posts that fingerprint before the entries close.
 *   2. Draw: entries are cleaned, de-duplicated and sorted, so the order they were pasted in does not matter.
 *      The winners follow from SHA-256(seed + "\n" + list fingerprint) with an unbiased shuffle.
 *   3. Reveal: the host posts the seed. Anyone can check that it matches the fingerprint and re-run the draw.
 *
 * Because the seed was fixed before the list was known, the host cannot pick a seed that favours someone.
 */
import { sha256 } from '@noble/hashes/sha256';
import { addressNetwork } from './address.js';
import { isHandle } from './handle.js';

export const MAX_ENTRIES = 10_000;
export const MAX_WINNERS = 100;

export interface Entry {
  /** Canonical text: "@name" (lower case) or a Dogecoin address. */
  id: string;
  kind: 'handle' | 'address';
}

const enc = new TextEncoder();
export function hex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
export const sha256Hex = (s: string): string => hex(sha256(enc.encode(s)));

/** A fresh 32-byte seed as 64 lowercase hex characters. */
export function newSeed(rand: (b: Uint8Array) => Uint8Array = (b) => globalThis.crypto.getRandomValues(b)): string {
  return hex(rand(new Uint8Array(32)));
}
export const isSeed = (s: string): boolean => /^[0-9a-f]{64}$/.test(s);
/** The fingerprint to post first. */
export function commitment(seed: string): string {
  if (!isSeed(seed)) throw new Error('bad seed');
  return sha256Hex(seed);
}
export const revealMatches = (seed: string, commit: string): boolean => isSeed(seed) && /^[0-9a-f]{64}$/.test(commit) && commitment(seed) === commit;

export interface ParsedList {
  entries: Entry[];
  /** Lines or words that are neither a handle nor an address. */
  invalid: string[];
  duplicates: number;
  /** Blank lines that were ignored. */
  blanks: number;
  /** How many lines were not an entry (the `invalid` list is cut at 50). */
  invalidCount: number;
}

/**
 * Reads a pasted list. Each line is one entry: a handle ("@name" or "name") or a Dogecoin address. A line with
 * more text (a copied reply, say) gives every "@name" and address found in it. Handles are lower-cased with "@".
 */
export function parseEntries(text: string): ParsedList {
  const all = (typeof text === 'string' ? text : '').trim().split(/\r\n|\n|\r/).map((t) => t.trim());
  const lines = all.filter(Boolean);
  const blanks = all.length - lines.length;
  let invalidCount = 0;
  const seen = new Set<string>();
  const entries: Entry[] = [];
  const invalid: string[] = [];
  let duplicates = 0;
  const add = (e: Entry): void => {
    if (seen.has(e.id)) duplicates++;
    else {
      seen.add(e.id);
      entries.push(e);
    }
  };
  const whole = (raw: string): Entry | null => {
    if (addressNetwork(raw)) return { id: raw, kind: 'address' };
    const h = raw.replace(/^@/, '');
    if (isHandle(h) && (raw.startsWith('@') || !/^\d+$/.test(h))) return { id: '@' + h.toLowerCase(), kind: 'handle' };
    return null;
  };
  for (const line of lines.slice(0, MAX_ENTRIES * 2)) {
    const one = whole(line.replace(/[,;]+$/, ''));
    if (one) {
      add(one);
      continue;
    }
    const found: Entry[] = [];
    for (const m of line.matchAll(/(^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{1,30})(?![A-Za-z0-9_])|\b([1-9A-HJ-NP-Za-km-z]{33,35})\b/g)) {
      if (m[2] && isHandle(m[2])) found.push({ id: '@' + m[2].toLowerCase(), kind: 'handle' });
      else if (m[3] && addressNetwork(m[3])) found.push({ id: m[3], kind: 'address' });
    }
    if (found.length) found.forEach(add);
    else {
      invalidCount++;
      if (invalid.length < 50) invalid.push(line.length > 40 ? line.slice(0, 40) + '...' : line);
    }
  }
  entries.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { entries: entries.slice(0, MAX_ENTRIES), invalid, duplicates, blanks, invalidCount };
}

/** SHA-256 of the sorted entries joined with "\n". */
export function listFingerprint(entries: readonly Entry[]): string {
  return sha256Hex(entries.map((e) => e.id).join('\n'));
}

/** A stream of uniform integers from SHA-256 in counter mode. */
export class HashStream {
  private block: Uint8Array = new Uint8Array(0);
  private pos = 0;
  private counter = 0;
  constructor(private readonly key: Uint8Array) {}
  private u32(): number {
    if (this.pos + 4 > this.block.length) {
      const c = new Uint8Array(this.key.length + 4);
      c.set(this.key);
      new DataView(c.buffer).setUint32(this.key.length, this.counter++);
      this.block = sha256(c);
      this.pos = 0;
    }
    const v = new DataView(this.block.buffer, this.block.byteOffset).getUint32(this.pos);
    this.pos += 4;
    return v;
  }
  /** Uniform integer in [0, n) by rejection sampling (no modulo bias). */
  below(n: number): number {
    if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new RangeError('n');
    const limit = Math.floor(2 ** 32 / n) * n;
    for (;;) {
      const v = this.u32();
      if (v < limit) return v % n;
    }
  }
}

export interface DrawResult {
  winners: Entry[];
  listHash: string;
  commit: string;
}

/** Draws `count` different winners. Deterministic from the seed and the list; the pasted order does not matter. */
export function draw(seed: string, entries: readonly Entry[], count: number): DrawResult {
  if (!isSeed(seed)) throw new Error('bad seed');
  if (!Number.isInteger(count) || count < 1) throw new RangeError('count');
  const sorted = [...entries].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const listHash = listFingerprint(sorted);
  const stream = new HashStream(sha256(enc.encode(`${seed}\n${listHash}`)));
  const pool = sorted.slice();
  const n = Math.min(count, pool.length, MAX_WINNERS);
  // partial Fisher-Yates: position i gets a uniform pick from what is left
  for (let i = 0; i < n; i++) {
    const j = i + stream.below(pool.length - i);
    [pool[i], pool[j]] = [pool[j] as Entry, pool[i] as Entry];
  }
  return { winners: pool.slice(0, n), listHash, commit: commitment(seed) };
}

export type DrawCheck =
  | { ok: false; reason: 'bad_seed' | 'bad_count' | 'no_entries' }
  | {
      ok: true;
      winners: Entry[];
      /** SHA-256 of the sorted list (what the draw used). */
      listHash: string;
      /** The seed's fingerprint, to compare with the one posted before the draw. */
      commit: string;
      /** null when no fingerprint was given to compare with. */
      commitMatches: boolean | null;
      /** null when no list fingerprint (or prefix of one) was given to compare with. */
      listMatches: boolean | null;
    };

/**
 * Re-runs a draw the way a checker does: the revealed seed, the same entries (a list or the pasted text) and the same
 * number of winners. Optionally compares the seed with the fingerprint posted first (`commit`) and the list with the
 * list fingerprint, or the 16-character prefix of it that a check link carries (`listPrefix`). Never throws.
 */
export function verifyDraw(o: { seed: string; entries: readonly Entry[] | string; count: number; commit?: string; listPrefix?: string }): DrawCheck {
  const seed = typeof o.seed === 'string' ? o.seed.trim().toLowerCase() : '';
  if (!isSeed(seed)) return { ok: false, reason: 'bad_seed' };
  if (!Number.isInteger(o.count) || o.count < 1 || o.count > MAX_WINNERS) return { ok: false, reason: 'bad_count' };
  const entries = typeof o.entries === 'string' ? parseEntries(o.entries).entries : o.entries;
  if (!entries.length) return { ok: false, reason: 'no_entries' };
  const r = draw(seed, entries, o.count);
  const c = (o.commit ?? '').trim().toLowerCase();
  const lp = (o.listPrefix ?? '').trim().toLowerCase();
  return {
    ok: true,
    winners: r.winners,
    listHash: r.listHash,
    commit: r.commit,
    commitMatches: c ? revealMatches(seed, c) : null,
    listMatches: lp ? /^[0-9a-f]{16,64}$/.test(lp) && r.listHash.startsWith(lp) : null,
  };
}

/**
 * The check link: /x/giveaway/#c~<seed>~<count>~<list fingerprint first 16>. The list itself is not in the link
 * (it can be long): the checker pastes it, and the page confirms the fingerprint matches.
 */
export function encodeCheck(seed: string, count: number, listHash: string): string {
  if (!isSeed(seed) || !/^[0-9a-f]{64}$/.test(listHash) || !Number.isInteger(count) || count < 1 || count > MAX_WINNERS) throw new Error('bad check');
  return `c~${seed}~${count}~${listHash.slice(0, 16)}`;
}
export function decodeCheck(fragment: string): { seed: string; count: number; listPrefix: string } | null {
  const f = (fragment.startsWith('#') ? fragment.slice(1) : fragment).replace(/%7e/gi, '~');
  const m = /^c~([0-9a-f]{64})~([1-9][0-9]{0,2})~([0-9a-f]{16})$/.exec(f);
  if (!m) return null;
  const count = Number(m[2]);
  if (count > MAX_WINNERS) return null;
  return { seed: m[1] as string, count, listPrefix: m[3] as string };
}
