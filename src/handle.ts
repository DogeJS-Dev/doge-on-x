/** X usernames: 1 to 15 letters, digits or underscores. Shown with "@", compared without case. */
export const HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;

/** Reads what a person typed ("@name", "name", "x.com/name", "https://twitter.com/name") as a handle, or null. */
export function parseHandle(input: string): string | null {
  if (typeof input !== 'string') return null;
  let t = input.trim();
  const m = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/?(?:[?#].*)?$/i.exec(t);
  if (m) t = m[1] as string;
  if (t.startsWith('@')) t = t.slice(1);
  return HANDLE_RE.test(t) ? t : null;
}

/** A plain hint for a handle that is not valid yet. */
export function handleHint(input: string): string {
  const t = input.trim().replace(/^@/, '');
  if (!t) return 'Type your X username, like @dogejs_demo.';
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
  const t = (typeof input === 'string' ? input : '').trim();
  if (!t) return { ok: false, reason: 'Paste the link of your post.' };
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t);
  } catch {
    return { ok: false, reason: 'That is not a link.' };
  }
  const host = u.hostname.toLowerCase();
  if (!['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'].includes(host)) return { ok: false, reason: 'Paste a link to a post on x.com.' };
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, reason: 'Paste a link to a post on x.com.' };
  if (u.username || u.password || (u.port && u.port !== '443')) return { ok: false, reason: 'Paste a link to a post on x.com.' };
  const m = /^\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/([0-9]{1,20})(?:\/(?:photo|video)\/\d)?\/?$/.exec(u.pathname);
  if (!m) return { ok: false, reason: 'That is not a link to one post. Open your post and copy its link.' };
  if (!sameHandle(m[1] as string, handle)) return { ok: false, reason: `That post is from @${m[1]}, not @${handle}. Post the proof from @${handle}.` };
  const id = (m[2] as string).replace(/^0+/, '');
  if (!id) return { ok: false, reason: 'That is not a link to one post.' };
  return { ok: true, id };
}

/** https://x.com/<handle>/status/<id> */
export const postUrl = (handle: string, id: string): string => `https://x.com/${handle}/status/${id}`;
