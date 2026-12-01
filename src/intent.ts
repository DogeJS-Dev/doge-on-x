/**
 * X post composer links ("web intents"): free, no API, no account on our side. They open X with a post filled in;
 * the person reviews it and presses Post. They cannot attach images.
 */
import { graphemes } from './text.js';
import { isHandle } from './handle.js';

export const POST_LIMIT = 280;
/** X counts every link as 23 characters (it wraps them in t.co). */
export const URL_WEIGHT = 23;
/** Our texts stay comfortably under the limit. */
export const OUR_LIMIT = 240;

/**
 * Length of a post as X counts it (twitter-text v3 weighting): most Latin, Greek, Cyrillic, Hebrew and Arabic
 * characters count 1, everything else (CJK, emoji, ...) counts 2; an emoji sequence counts 2 in total; every URL counts 23.
 */
export function xLength(text: string, urls = 0): number {
  let n = 0;
  const parts = graphemes(text);
  for (const g of parts) {
    if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g)) {
      n += 2;
      continue;
    }
    for (const c of g) n += light(c.codePointAt(0) as number) ? 1 : 2;
  }
  return n + urls * URL_WEIGHT + (urls > 0 && text ? urls : 0); // X joins the url with a space
}

function light(cp: number): boolean {
  return (cp >= 0 && cp <= 0x10ff) || (cp >= 0x2000 && cp <= 0x200d) || (cp >= 0x2010 && cp <= 0x201f) || (cp >= 0x2032 && cp <= 0x2037);
}

export interface PostDraft {
  text: string;
  /** Added after the text by X; counts 23. */
  url?: string;
}

/** https://x.com/intent/post?text=...&url=... Throws if the draft would not fit in one post. */
export function postIntentUrl(d: PostDraft): string {
  const text = d.text.normalize('NFC');
  if (xLength(text, d.url ? 1 : 0) > POST_LIMIT) throw new Error('post too long');
  const q = new URLSearchParams();
  q.set('text', text);
  if (d.url) {
    const u = new URL(d.url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('bad url');
    q.set('url', u.href);
  }
  // URLSearchParams writes spaces as "+", which X reads; %20 is safer everywhere.
  return 'https://x.com/intent/post?' + q.toString().replace(/\+/g, '%20');
}

/** https://x.com/intent/follow?screen_name=... */
export function followIntentUrl(handle: string): string {
  if (!isHandle(handle)) throw new Error('bad handle');
  return `https://x.com/intent/follow?screen_name=${handle}`;
}

/** Cuts a text so that text + url fits in `limit` (X's way of counting), ending with "..." when cut. */
export function fitPost(text: string, hasUrl: boolean, limit = OUR_LIMIT): string {
  if (xLength(text, hasUrl ? 1 : 0) <= limit) return text;
  const g = graphemes(text);
  let lo = 0;
  let hi = g.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (xLength(g.slice(0, mid).join('').trimEnd() + '\u2026', hasUrl ? 1 : 0) <= limit) lo = mid;
    else hi = mid - 1;
  }
  let out = g.slice(0, lo).join('');
  // Do not end in the middle of a word when we can avoid it.
  const sp = out.lastIndexOf(' ');
  if (sp > out.length * 0.6) out = out.slice(0, sp);
  return out.trimEnd() + '\u2026';
}

/** Counter for a post box: how much of X's 280 is used by `text` plus `urls` links, and what is left. */
export function postMeter(text: string, urls = 0): { used: number; left: number; limit: number; over: boolean } {
  const used = xLength(text, urls);
  return { used, left: POST_LIMIT - used, limit: POST_LIMIT, over: used > POST_LIMIT };
}
