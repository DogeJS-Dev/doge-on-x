/**
 * Doge-speak: "We launched the new rocket today" -> "such rocket. very new. much launched. wow."
 * Rule-based and deterministic: the same words and the same round always give the same lines. Only the person's own
 * words and a small fixed vocabulary are used, so nothing is ever inserted (no names, no mentions, no links).
 * Input with a blocked word is refused as a whole.
 */
import { isBlockedText, FRIENDLY_REFUSAL } from './safety.js';
import { cleanText, graphemes } from './text.js';

export const MAX_INPUT = 200;

const STOP = new Set(
  ('a an the and or but nor so yet for to of in on at by with from up down out over under into onto off about above below after before ' +
    'is am are was were be been being do does did done have has had having will would shall should can could may might must ' +
    'i me my mine myself we us our ours you your yours he him his she her hers it its they them their theirs this that these those ' +
    'what which who whom whose when where why how all any both each few more most other some such no not only own same than too very ' +
    'just also now then there here again once ever still even really quite rather much many lot lots get got gets go goes going went ' +
    'make made makes let lets say said says im ive youre its dont doesnt didnt cant wont isnt arent wasnt thats theres one two ' +
    'today tonight yesterday tomorrow day week thing things stuff something anything everything nothing new-ish okay ok yeah yes hey hi hello ' +
    'like as if because while until though although since whether wow such doge').split(' '),
);

const ADJ = new Set(
  ('amazing awesome cool new big small happy good great fast hot cold nice fun funny beautiful cute epic smart rich strong wild crazy best ' +
    'huge tiny early late bright dark free easy hard real magic lucky brave proud calm fresh sweet tasty fancy shiny loud quiet soft bold ' +
    'young old long short high low quick slow kind warm wise clever silly happy sad glad cozy chill legendary ready busy sunny rainy snowy ' +
    'golden green blue red yellow pink purple orange black white brilliant perfect fantastic incredible wonderful excellent').split(' '),
);

const MOD = {
  adj: ['so', 'very'],
  noun: ['such', 'much'],
  plural: ['many', 'such'],
  ing: ['much', 'very', 'so'],
  ed: ['very', 'so'],
  ly: ['so', 'very'],
} as const;
type Kind = keyof typeof MOD;

const CLOSERS = ['wow.', 'wow.', 'wow.', 'amaze.', 'excite.', 'so doge.', 'much happy.'];
/** Extra closers for tone 2 ("very doge"): more shouting, all from the fixed vocabulary. */
const CLOSERS_MORE = ['much wow.', 'such amaze.', 'very excite.', 'so wow.', 'to the moon.', 'many wow.', 'very doge.', 'such happy.', 'wow. much wow.', 'amaze. wow.'];
const OPENERS_MORE = ['wow.', 'such doge.', 'much hello.', 'very wow.'];

/** 0 = mild (short, calm), 1 = classic, 2 = very doge (more words, more wow). */
export type Tone = 0 | 1 | 2;
const QUIET = [
  ['much quiet.', 'very mystery.', 'wow.'],
  ['such few words.', 'very calm.', 'wow.'],
  ['so short.', 'much sweet.', 'wow.'],
];

/** Word class from a small word list and common English endings. */
export function kindOf(w: string): Kind {
  if (ADJ.has(w)) return 'adj';
  if (w.length > 4 && w.endsWith('ing')) return 'ing';
  if (w.length > 4 && w.endsWith('ed')) return 'ed';
  if (w.length > 4 && w.endsWith('ly')) return 'ly';
  if (/(ful|ous|ive|able|ible|ic|ish|less|est)$/.test(w) && w.length > 4) return 'adj';
  if (w.length > 3 && w.endsWith('s') && !/(ss|us|is|ous)$/.test(w)) return 'plural';
  return 'noun';
}

/** Content words of the input, in order, lower case, without duplicates. Mentions, links and hashtags signs are dropped. */
export function contentWords(input: string): string[] {
  let t = cleanText(input).toLowerCase();
  t = t.replace(/https?:\/\/\S+|www\.\S+|\b\S+\.(?:com|org|net|io|xyz|app|dev|co)\b\S*/g, ' ');
  t = t.replace(/(^|\s)@\w+/g, ' ').replace(/[#$]/g, ' ');
  const words = t.match(/[\p{L}\p{N}][\p{L}\p{N}'\u2019]*/gu) ?? [];
  const out: string[] = [];
  for (let w of words) {
    w = w.replace(/['\u2019](s|re|ve|ll|d|m|t)$/u, '').replace(/['\u2019]/g, '');
    if (graphemes(w).length < 2 || graphemes(w).length > 24) continue;
    if (/^\d+$/.test(w)) continue;
    if (STOP.has(w)) continue;
    if (!out.includes(w)) out.push(w);
  }
  return out.slice(0, 8);
}

/** FNV-1a 32-bit. */
function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(s)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
/** mulberry32: small deterministic generator (not for anything secret). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SpeakResult = { ok: true; lines: string[] } | { ok: false; reason: string };

/** `count` doge-speak lines for round `round` (the shuffle button adds one). */
export function dogeSpeak(input: string, round = 0, count = 5, tone: Tone = 1): SpeakResult {
  const text = cleanText(input);
  if (!text) return { ok: false, reason: 'Type a sentence first.' };
  if (graphemes(text).length > MAX_INPUT) return { ok: false, reason: `Keep it under ${MAX_INPUT} characters.` };
  if (isBlockedText(text)) return { ok: false, reason: FRIENDLY_REFUSAL };
  const words = contentWords(text);
  const lines: string[] = [];
  if (words.length === 0) {
    for (let i = 0; i < Math.min(count, QUIET.length); i++) lines.push((QUIET[(i + round) % QUIET.length] as string[]).join(' '));
    return { ok: true, lines };
  }
  const base = hash32(words.join(' '));
  for (let attempt = 0; lines.length < count && attempt < count * 6; attempt++) {
    const r = rng(base ^ Math.imul(round * 1000 + attempt + 1, 0x9e3779b1));
    const pickN = Math.min(words.length, tone === 0 ? 1 + Math.floor(r() * 2) : tone === 2 ? 3 + Math.floor(r() * 3) : 2 + Math.floor(r() * 3)); // mild 1..2, classic 2..4, very 3..5
    // keep the original order, so the line still reads like the sentence
    const idx = words.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [idx[i], idx[j]] = [idx[j] as number, idx[i] as number];
    }
    const chosen = idx.slice(0, pickN).sort((a, b) => a - b).map((i) => words[i] as string);
    const used = new Set<string>();
    const parts = chosen.map((w) => {
      const opts = MOD[kindOf(w)] as readonly string[];
      let m = opts[Math.floor(r() * opts.length)] as string;
      if (used.has(m)) m = opts.find((o) => !used.has(o)) ?? (['such', 'much', 'very', 'so', 'many'].find((o) => !used.has(o)) as string);
      used.add(m);
      return `${m} ${w}.`;
    });
    const closers = tone === 2 ? CLOSERS_MORE : CLOSERS;
    const closer = tone === 0 ? 'wow.' : (closers[Math.floor(r() * closers.length)] as string);
    const opener = tone === 2 ? (OPENERS_MORE[Math.floor(r() * OPENERS_MORE.length)] as string) : 'wow.';
    const line = r() < (tone === 2 ? 0.45 : tone === 0 ? 0 : 0.2) ? [opener, ...parts].join(' ') : [...parts, closer].join(' ');
    if (!lines.includes(line) && !isBlockedText(line)) lines.push(line);
  }
  return { ok: true, lines };
}
