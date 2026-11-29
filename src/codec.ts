/**
 * The X link fragment (tip pages and proofs). Everything after `#` stays in the browser: X and our host never see it.
 * Text only, strict and versioned. Fields are joined with "~" (never in a handle, address, host or base64url):
 *
 *   1~<handle>~<address>~<check>                                              a tip link (claimed handle)
 *   1~<handle>~<address>~<host>~<nonce>~<issued>~<expires>~<sig>~<post>~<check>  with a signed proof
 *
 *   handle   X username, 1-15 of A-Z a-z 0-9 _ (case kept: it is part of the signed text)
 *   address  a Dogecoin address (main or test network)
 *   host     "" for dogejs.com, else the host[:port] the proof was signed on
 *   nonce    16-128 letters or digits, from the sign-in challenge
 *   issued   when it was signed, ms since 1970 (no leading zeros)
 *   expires  "" or seconds from issued to the challenge's expiry, 1-86400
 *   sig      the 65-byte message signature, base64url without padding (87 characters)
 *   post     "" or the id of the post on X that carries the proof (digits)
 *   check    CRC-32 of everything before "~check", 8 lowercase hex digits
 *
 * One value has exactly one spelling, so a link cannot be "the same but different". The check catches links that
 * were cut or garbled in an app; it is not a signature. The signature is checked separately (proof.ts).
 */
import { addressNetwork, type Network } from './address.js';
import { crcHex } from './crc.js';
import { HANDLE_RE } from './handle.js';

export const VERSION = '1';
export const MAX_FRAGMENT = 600;
export const DOGEJS_HOST = 'dogejs.com';
export const MAX_EXPIRES = 86_400;
/** 2020-01-01 to 2100-01-01: anything else is not a real signing time. */
const MIN_ISSUED = 1_577_836_800_000;
const MAX_ISSUED = 4_102_444_800_000;

export interface Proof {
  /** host[:port] the challenge was signed for; "dogejs.com" for the real site. */
  host: string;
  nonce: string;
  /** ms since 1970 */
  issued: number;
  /** seconds from issued to expiry, or 0 for none */
  expires: number;
  /** standard base64 (88 characters, with "=") as wallets give it */
  signature: string;
  /** id of the post on X, or "" */
  post: string;
}

export interface XRecord {
  handle: string;
  address: string;
  network: Network;
  proof?: Proof;
}

export type Decoded = { ok: true; record: XRecord } | { ok: false; reason: 'empty' | 'too long' | 'malformed' | 'unknown version' | 'damaged' | 'bad field' };

/** 88-char standard base64 of 65 bytes -> 87-char base64url, or null when it is not exactly that. */
export function sigToUrl(sig: string): string | null {
  if (typeof sig !== 'string' || !/^[A-Za-z0-9+/]{86}[AEIMQUYcgkosw048]=$/.test(sig)) return null;
  return sig.slice(0, 87).replace(/\+/g, '-').replace(/\//g, '_');
}
/** 87-char base64url -> 88-char standard base64, or null when not canonical (the last character's spare bits must be zero). */
export function sigFromUrl(s: string): string | null {
  if (!/^[A-Za-z0-9_-]{86}[AEIMQUYcgkosw048]$/.test(s)) return null;
  return s.replace(/-/g, '+').replace(/_/g, '/') + '=';
}
export const isB64Sig = (s: string): boolean => sigToUrl(s) !== null;

const HOST_RE = /^(?=.{1,261}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*(?::[1-9][0-9]{0,4})?$/;

/** The origin a proof was signed on: https, except plain http for localhost and 127.0.0.1 (local testing). */
export function originOf(host: string): string {
  const name = host.replace(/:\d+$/, '');
  return (name === 'localhost' || name === '127.0.0.1' ? 'http://' : 'https://') + host;
}

export function encodeRecord(r: XRecord): string {
  if (!HANDLE_RE.test(r.handle)) throw new Error('bad handle');
  if (addressNetwork(r.address) !== r.network) throw new Error('bad address');
  const parts = [VERSION, r.handle, r.address];
  if (r.proof) {
    const p = r.proof;
    const sig = sigToUrl(p.signature);
    if (!sig) throw new Error('bad signature');
    if (!HOST_RE.test(p.host)) throw new Error('bad host');
    if (!/^[A-Za-z0-9]{16,128}$/.test(p.nonce)) throw new Error('bad nonce');
    if (!Number.isInteger(p.issued) || p.issued < MIN_ISSUED || p.issued > MAX_ISSUED) throw new Error('bad time');
    if (!Number.isInteger(p.expires) || p.expires < 0 || p.expires > MAX_EXPIRES) throw new Error('bad expiry');
    if (!/^(|[1-9][0-9]{0,19})$/.test(p.post)) throw new Error('bad post');
    parts.push(p.host === DOGEJS_HOST ? '' : p.host, p.nonce, String(p.issued), p.expires ? String(p.expires) : '', sig, p.post);
  }
  const body = parts.join('~');
  return `${body}~${crcHex(body)}`;
}

export function decodeRecord(fragment: string): Decoded {
  if (typeof fragment !== 'string') return { ok: false, reason: 'empty' };
  let f = fragment.startsWith('#') ? fragment.slice(1) : fragment;
  // Some apps percent-encode "~" when they pass a link on. That is the only escape we undo.
  f = f.replace(/%7e/gi, '~');
  if (!f) return { ok: false, reason: 'empty' };
  if (f.length > MAX_FRAGMENT) return { ok: false, reason: 'too long' };
  if (!/^[A-Za-z0-9_.:~-]+$/.test(f)) return { ok: false, reason: 'malformed' };
  const parts = f.split('~');
  if (parts[0] !== VERSION) return { ok: false, reason: /^\d{1,3}$/.test(parts[0] ?? '') ? 'unknown version' : 'malformed' };
  if (parts.length !== 4 && parts.length !== 10) return { ok: false, reason: 'malformed' };
  const check = parts[parts.length - 1] as string;
  const body = parts.slice(0, -1).join('~');
  if (!/^[0-9a-f]{8}$/.test(check)) return { ok: false, reason: 'malformed' };
  if (crcHex(body) !== check) return { ok: false, reason: 'damaged' };
  const [, handle, address] = parts as [string, string, string];
  if (!HANDLE_RE.test(handle)) return { ok: false, reason: 'bad field' };
  const network = addressNetwork(address);
  if (!network || address !== address.trim()) return { ok: false, reason: 'bad field' };
  const record: XRecord = { handle, address, network };
  if (parts.length === 10) {
    const [hostF, nonce, issuedF, expF, sigF, post] = parts.slice(3, 9) as [string, string, string, string, string, string];
    if (hostF !== '' && (!HOST_RE.test(hostF) || hostF === DOGEJS_HOST)) return { ok: false, reason: 'bad field' };
    if (!/^[A-Za-z0-9]{16,128}$/.test(nonce)) return { ok: false, reason: 'bad field' };
    if (!/^[1-9][0-9]{12}$/.test(issuedF)) return { ok: false, reason: 'bad field' };
    const issued = Number(issuedF);
    if (issued < MIN_ISSUED || issued > MAX_ISSUED) return { ok: false, reason: 'bad field' };
    if (!/^(|[1-9][0-9]{0,4})$/.test(expF) || Number(expF) > MAX_EXPIRES) return { ok: false, reason: 'bad field' };
    const signature = sigFromUrl(sigF);
    if (!signature) return { ok: false, reason: 'bad field' };
    if (!/^(|[1-9][0-9]{0,19})$/.test(post)) return { ok: false, reason: 'bad field' };
    record.proof = { host: hostF || DOGEJS_HOST, nonce, issued, expires: expF ? Number(expF) : 0, signature, post };
  }
  return { ok: true, record };
}

/**
 * Reads a whole link ("https://dogejs.com/x/t/#1~..."), or just the part after "#", as a record. Only the fragment is
 * read: the host and path are not checked, so a copy of the pages on another site reads the same links.
 */
export function decodeLink(link: string): Decoded {
  if (typeof link !== 'string') return { ok: false, reason: 'empty' };
  const t = link.trim();
  const i = t.indexOf('#');
  return decodeRecord(i >= 0 ? t.slice(i + 1) : t);
}

/** Plain words for a link that could not be read. */
export function decodeProblem(reason: Exclude<Decoded, { ok: true }>['reason']): string {
  if (reason === 'empty') return 'This link has nothing after the # sign.';
  if (reason === 'damaged' || reason === 'malformed' || reason === 'too long') return 'This link looks cut short or changed. Ask for the link again.';
  if (reason === 'unknown version') return 'This link was made by a newer version of this page. Reload the page and try again.';
  return 'Something in this link is not valid, so nothing from it was used.';
}
