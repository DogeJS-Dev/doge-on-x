/** Shared bits for the X pages: links, the "Post on X" button, image download and copy, address field. */
import { addressHint, addressNetwork, looksSecret } from '../address.js';
import { el, flashButton } from '../../shared/dom.js';
import { toBlob, X_PATH } from '../canvas.js';
import { postIntentUrl, postMeter, type PostDraft } from '../intent.js';
import { handleFeedback } from '../handle.js';
import { DOGEJS_HOST } from '../codec.js';
import { SITE } from '../links.js';

export { byId, el, clear, copyWithFlash, flashButton, wireDialog, downloadText, downloadBlob } from '../../shared/dom.js';

/** Links point at dogejs.com in production and at this server when testing locally. */
export const BASE = typeof location !== 'undefined' && location.hostname !== DOGEJS_HOST && location.protocol.startsWith('http') ? location.origin : SITE;
/** Proofs this page accepts: signed on dogejs.com, or on this very host (local testing). */
export const HOSTS: string[] = typeof location !== 'undefined' && location.host !== DOGEJS_HOST && location.host ? [DOGEJS_HOST, location.host] : [DOGEJS_HOST];
/** Path from this page to the site root (pages are /x/, /x/<tool>/ and /x/<tool>/app/). */
export const ROOT = (() => {
  if (typeof location === 'undefined') return '../../';
  if (/\/x\/[a-z]+\/app\/$/.test(location.pathname)) return '../../../';
  return /\/x\/[a-z]+\/$/.test(location.pathname) ? '../../' : '../';
})();
export const img = (name: string): string => `${ROOT}images/${name}`;

/** The X mark as an inline SVG (unmodified path; colour comes from CSS: fill: currentColor). */
export function xMark(cls = 'xk-mark'): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1200 1227');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', cls);
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', X_PATH);
  svg.append(p);
  return svg;
}

/**
 * Points an <a class="xk-post"> at the X composer. It is a real link (opens in a new tab), so it works with the
 * keyboard, on phones (the X app may open it) and with JavaScript-blocked popups.
 */
export function setPost(a: HTMLAnchorElement, draft: PostDraft | null): void {
  if (!draft) {
    a.removeAttribute('href');
    a.setAttribute('aria-disabled', 'true');
    return;
  }
  a.href = postIntentUrl(draft);
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.removeAttribute('aria-disabled');
}

/** Saves a canvas as a PNG file. */
export async function downloadCanvas(canvas: HTMLCanvasElement, name: string): Promise<void> {
  const blob = await toBlob(canvas);
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name, class: 'ap-offscreen' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** True when this browser can put an image on the clipboard. */
export const canCopyImage = (): boolean =>
  typeof navigator !== 'undefined' && !!navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof (globalThis as { ClipboardItem?: unknown }).ClipboardItem === 'function';

/** Copies a canvas as a PNG image. Resolves false when the browser refuses. */
export async function copyCanvas(canvas: HTMLCanvasElement): Promise<boolean> {
  if (!canCopyImage()) return false;
  try {
    const item = new ClipboardItem({ 'image/png': toBlob(canvas) });
    await navigator.clipboard.write([item]);
    return true;
  } catch {
    return false;
  }
}

export type AddrState = { ok: true; address: string; network: 'mainnet' | 'testnet' } | { ok: false };

/**
 * Wires a Dogecoin address input: green "Looks good." when valid, a plain hint otherwise; secrets are cleared.
 * Calls back with the state on every change.
 */
export function addressField(input: HTMLInputElement, state: HTMLElement, onChange: (s: AddrState) => void, idle = 'Starts with D.'): () => AddrState {
  let cur: AddrState = { ok: false };
  const run = () => {
    const v = input.value.trim();
    state.classList.remove('u-ok', 'u-bad');
    if (looksSecret(v)) {
      input.value = '';
      state.textContent = 'That looked like a private key or recovery phrase. It was cleared. Never paste those into a website.';
      state.classList.add('u-bad');
      cur = { ok: false };
    } else if (!v) {
      state.textContent = idle;
      cur = { ok: false };
    } else {
      const net = addressNetwork(v);
      if (net) {
        state.textContent = net === 'testnet' ? 'Looks good. (A test network address.)' : 'Looks good.';
        state.classList.add('u-ok');
        cur = { ok: true, address: v, network: net };
      } else {
        state.textContent = addressHint(v);
        state.classList.add('u-bad'); // shown calmly while typing; the form kit makes it red after the field is left
        cur = { ok: false };
      }
    }
    onChange(cur);
  };
  input.addEventListener('input', run);
  run();
  return () => cur;
}

/** "28 Nov 2026" in the reader's own language. */
export function shortDate(ms: number): string {
  const d = new Date(ms);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A test-network demo address that nobody can spend from in real money. */
export const DEMO_ADDRESS = 'nUCAGGgZEPN1QyknmQe1oAku817bQAFKFt';
export const DEMO_HANDLE = 'your_handle_goes_here';

/**
 * Wires an X username field (the "@" is drawn beside it): spaces, "@", links and invisible characters are cleaned as
 * people type or paste, a plain hint or a green "Looks good" follows. Calls back with the handle or null.
 */
export function handleField(input: HTMLInputElement, state: HTMLElement, onChange: (h: string | null) => void, idle: string): () => string | null {
  let cur: string | null = null;
  const run = (): void => {
    const raw = input.value;
    const f = handleFeedback(raw);
    state.classList.remove('u-ok', 'u-bad');
    if (!raw.trim()) {
      state.textContent = idle;
      cur = null;
    } else if (f.ok) {
      // show the cleaned name (but never fight the person while they type a partial one)
      if (input.value !== f.handle) input.value = f.handle;
      state.textContent = `Looks good: @${f.handle}${f.note ? '. ' + f.note : ''}`;
      state.classList.add('u-ok');
      cur = f.handle;
    } else {
      state.textContent = f.hint;
      state.classList.add('u-bad');
      cur = null;
      // an "@" or spaces are cleaned even when the rest is not valid yet
      const c = raw.replace(/\s+/g, '').replace(/^@+/, '');
      if (c !== raw) input.value = c;
    }
    onChange(cur);
  };
  input.addEventListener('input', run);
  run();
  return () => cur;
}

/** Sets the numbered progress list (`<ol class="ap-progress">` with `<li><span class="dot"></span>Label</li>`): done steps, then the current one. */
export function setProgress(ol: HTMLElement, current: number, done: readonly number[] = []): void {
  Array.from(ol.children).forEach((li, i) => {
    li.classList.toggle('is-done', done.includes(i) || i < current);
    li.classList.toggle('is-current', i === current && !done.includes(i));
    if (i === current) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
}

/** Download and Copy image buttons with the same feedback everywhere: "Saved" / "Copied" / "Use Download instead". */
export function wireImageButtons(download: HTMLButtonElement, copy: HTMLButtonElement | null, canvas: HTMLCanvasElement, name: string | (() => string)): void {
  download.addEventListener('click', async () => {
    try {
      await downloadCanvas(canvas, typeof name === 'function' ? name() : name);
      flashButton(download, 'Saved', true);
    } catch {
      flashButton(download, 'Could not save', false);
    }
  });
  if (!copy) return;
  if (!canCopyImage()) copy.hidden = true;
  copy.addEventListener('click', async () => flashButton(copy, (await copyCanvas(canvas)) ? 'Copied' : 'Use Download instead', true));
}

/** A live "x / 280" counter for a post (the link counts 23). */
export function meterText(text: string, urls = 1): { text: string; over: boolean } {
  const m = postMeter(text, urls);
  return { text: m.over ? `${-m.left} over the 280 limit` : `${m.used} of ${m.limit} characters`, over: m.over };
}

/** localStorage that never throws (private windows, blocked storage). */
export const store = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string): void {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* kept in memory only */
    }
  },
  del(k: string): void {
    try {
      localStorage.removeItem(k);
    } catch {
      /* none */
    }
  },
};
