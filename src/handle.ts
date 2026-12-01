/** X usernames: 1 to 15 letters, digits or underscores. Shown with "@", compared without case. */
export const HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;

/**
 * Example names for docs, placeholders and pictures: 16 to 30 characters, words of letters joined by "_", starting with
 * "your_" or "example_" (like "your_handle_goes_here" or "example_winner_one"). X never issues a name longer than
 * 15 characters, so these can never point at a real person's account. The tools accept them so an example can be
 * followed to the end; anything else over 15 characters is still refused.
 */
export const EXAMPLE_HANDLE_RE = /^(?:your|example)(?:_[a-z]+){2,}$/i;
export const isExampleHandle = (h: string): boolean => typeof h === 'string' && h.length > 15 && h.length <= 30 && EXAMPLE_HANDLE_RE.test(h);
/** A handle the tools accept: a real X username (1 to 15 letters, digits, "_") or one of the example names above. */
export const isHandle = (h: string): boolean => typeof h === 'string' && (HANDLE_RE.test(h) || isExampleHandle(h));
/** The example name used in placeholders and docs. */
export const EXAMPLE_HANDLE = 'your_handle_goes_here';

/** Reads what a person typed ("@name", "name", "x.com/name", "https://twitter.com/name") as a handle, or null. */
export function parseHandle(input: string): string | null {
  if (typeof input !== 'string') return null;
  let t = input.trim();
  const m = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,30})\/?(?:[?#].*)?$/i.exec(t);
  if (m) t = m[1] as string;
  if (t.startsWith('@')) t = t.slice(1);
  return isHandle(t) ? t : null;
}

/** A plain hint for a handle that is not valid yet. */
export function handleHint(input: string): string {
  const t = input.trim().replace(/^@/, '');
  if (!t) return 'Type your X username, the name after @ on your profile.';
  if (/\s/.test(t)) return 'A username has no spaces.';
  if (t.length > 15) return 'X usernames have at most 15 characters.';
  return 'Use only letters, numbers and underscores.';
}

export const sameHandle = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** https://x.com/<handle> */
export const profileUrl = (handle: string): string => `https://x.com/${handle}`;

/**
 * Checks a pasted post URL: it must be an x.com or twitter.com status URL, and the handle in its path must
 * equal `handle` (case-insensitive). Returns the post id (digits) or a reason.
 * Note: X shows a post at /<any name>/status/<id>, so the page also tells people to check who posted it.
 */
export function parsePostUrl(input: string, handle: string): { ok: true; id: string } | { ok: false; reason: string } {
  let t = (typeof input === 'string' ? input : '').trim();
  if (!t) return { ok: false, reason: 'Paste the link of your post.' };
  // pasted with words around it ("Check this https://x.com/me/status/1")? Use the first link in it.
  if (/\s/.test(t)) {
    const found = /(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter|t)\.(?:com|co)\/\S+/i.exec(t);
    if (!found) return { ok: false, reason: 'That is not a link. Open your post, then Share, then Copy link.' };
    t = found[0].replace(/[.,;)\]]+$/, '');
  }
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t);
  } catch {
    return { ok: false, reason: 'That is not a link.' };
  }
  const host = u.hostname.toLowerCase();
  if (host === 't.co') return { ok: false, reason: 'That is a short t.co link. Open your post on X and copy its own link (Share, then Copy link).' };
  if (!['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'].includes(host)) return { ok: false, reason: 'Paste a link to a post on x.com.' };
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, reason: 'Paste a link to a post on x.com.' };
  if (u.username || u.password || (u.port && u.port !== '443')) return { ok: false, reason: 'Paste a link to a post on x.com.' };
  const m = /^\/([A-Za-z0-9_]{1,30})\/status(?:es)?\/([0-9]{1,20})(?:\/(?:photo|video)\/\d)?\/?$/.exec(u.pathname);
  if (!m) {
    if (/^\/i\/(?:web\/)?status(?:es)?\/\d+/.test(u.pathname)) return { ok: false, reason: 'That link does not show who posted. Open the post and copy its link from the Share menu: it has your name in it.' };
    if (/^\/(?:home|explore|search|notifications|messages|i\/[a-z]+)\/?$/i.test(u.pathname) || u.pathname === '/') return { ok: false, reason: 'That is a page on X, not one post. Open your post, then Share, then Copy link.' };
    if (/^\/[A-Za-z0-9_]{1,15}\/?$/.test(u.pathname)) return { ok: false, reason: 'That is a profile link. Open the post itself and copy its link (it has /status/ and a number in it).' };
    if (/^\/hashtag\//i.test(u.pathname)) return { ok: false, reason: 'That is a hashtag page, not one post.' };
    return { ok: false, reason: 'That is not a link to one post. Open your post and copy its link.' };
  }
  if (!isHandle(m[1] as string)) return { ok: false, reason: 'That is not a link to one post. Open your post and copy its link.' };
  if ((m[1] as string).toLowerCase() === 'i' && handle.toLowerCase() !== 'i') return { ok: false, reason: 'That link does not show who posted. Open the post and copy its link from the Share menu: it has your name in it.' };
  if (!sameHandle(m[1] as string, handle)) return { ok: false, reason: `That post is from @${m[1]}, not @${handle}. Post the proof from @${handle}.` };
  const id = (m[2] as string).replace(/^0+/, '');
  if (!id) return { ok: false, reason: 'That is not a link to one post.' };
  return { ok: true, id };
}

/** https://x.com/<handle>/status/<id> */
export const postUrl = (handle: string, id: string): string => `https://x.com/${handle}/status/${id}`;

/**
 * Cleans what a person typed or pasted into a username field before it is checked: invisible characters and spaces
 * are removed, "x.com/name" and "https://twitter.com/name?s=20" give "name", leading "@" signs and trailing punctuation go.
 */
export function cleanHandleInput(input: string): string {
  let t = (typeof input === 'string' ? input : '').replace(/[\u0000-\u0020\u007F-\u00A0\u200B-\u200F\u2028-\u202F\u2060\uFEFF]+/g, '');
  const m = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/@?([A-Za-z0-9_]+)\/?(?:[?#].*)?$/i.exec(t);
  if (m) t = m[1] as string;
  return t.replace(/^@+/, '').replace(/[.,;:!?]+$/, '');
}

export type HandleFeedback = { ok: true; handle: string; note: string } | { ok: false; hint: string };

/** One call for the field: the cleaned name (or a plain hint), plus a soft note for names X rarely issues. */
export function handleFeedback(input: string): HandleFeedback {
  const c = cleanHandleInput(input);
  if (!c) return { ok: false, hint: 'Type your X username, the name after @ on your profile.' };
  const h = parseHandle(c);
  if (!h) {
    if (c.length > 15) return { ok: false, hint: `X usernames have at most 15 characters (this has ${c.length}).` };
    const bad = /[^A-Za-z0-9_]/.exec(c);
    return { ok: false, hint: bad ? `A username cannot contain "${bad[0]}". Use only letters, numbers and underscores.` : 'Use only letters, numbers and underscores.' };
  }
  return { ok: true, handle: h, note: h.length < 4 ? 'Short names are rare on X. Check it is spelled right.' : '' };
}
