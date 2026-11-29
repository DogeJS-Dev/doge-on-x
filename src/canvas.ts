/**
 * Canvas kit for the share images. Browser only. Text is measured and wrapped before drawing, so nothing overflows:
 * when the text is too long even at the smallest size, the last line ends with "...". Fonts are loaded first.
 */
import qrcode from 'qrcode-generator';
import { graphemes } from './text.js';

/** The X logo, exactly as in images/x-logo.svg (viewBox 0 0 1200 1227). Only scaled uniformly and filled. */
export const X_PATH =
  'M714.163 519.284L1160.89 0H1055.03L667.137 450.887L357.328 0H0L468.492 681.821L0 1226.37H105.866L515.491 750.218L842.672 1226.37H1200L714.137 519.284H714.163ZM569.165 687.828L521.697 619.934L144.011 79.6944H306.615L611.412 515.685L658.88 583.579L1055.08 1150.3H892.476L569.165 687.854V687.828Z';
export const X_W = 1200;
export const X_H = 1227;

export const INK = '#2F220C';
export const GOLD = '#FDC606';
export const CREAM = '#FFFBEF';

export const DISPLAY = "'Montserrat','Arial Black',system-ui,sans-serif";
export const BODY = "'Figtree',system-ui,-apple-system,'Segoe UI',sans-serif";
export const PIXEL = "'Pixelify Sans','Figtree',system-ui,sans-serif";
export const COMIC = "'Comic Sans MS','Comic Neue','Chalkboard SE','Figtree',system-ui,sans-serif";

/** Waits for the fonts the images use (at most `ms`), so the first image is drawn with the right letters. */
export async function fontsReady(ms = 3500): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const want = ['900 80px Montserrat', '800 80px Montserrat', '700 40px Figtree', '600 40px Figtree', '700 40px "Pixelify Sans"'];
  await Promise.race([
    Promise.all(want.map((f) => document.fonts.load(f).catch(() => []))).then(() => document.fonts.ready),
    new Promise((r) => setTimeout(r, ms)),
  ]);
}

const imgCache = new Map<string, Promise<HTMLImageElement>>();
/** Loads one of our own images (same origin). */
export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = imgCache.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const i = new Image();
      i.decoding = 'async';
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('image ' + src));
      i.src = src;
    });
    imgCache.set(src, p);
  }
  return p;
}

export function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.textBaseline = 'alphabetic';
  return { canvas, ctx };
}

/** The X mark, `h` pixels high, top-left at x,y. */
export function drawX(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, color: string): void {
  const s = h / X_H;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(X_PATH));
  ctx.restore();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws an image to cover the box (cropping), like CSS object-fit: cover. */
export function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number, fx = 0.5, fy = 0.5): void {
  const iw = (img as HTMLImageElement).naturalWidth || img.width;
  const ih = (img as HTMLImageElement).naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (iw - sw) * fx, (ih - sh) * fy, sw, sh, x, y, w, h);
}

/** Draws an image to fit inside the box, anchored by ax/ay (0 = left/top, 1 = right/bottom). Returns the drawn box. */
export function drawContain(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, ax = 0.5, ay = 1): { x: number; y: number; w: number; h: number } {
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  const dx = x + (w - dw) * ax;
  const dy = y + (h - dh) * ay;
  ctx.drawImage(img, dx, dy, dw, dh);
  return { x: dx, y: dy, w: dw, h: dh };
}

export interface FitOptions {
  /** CSS font for a size, e.g. (s) => `900 ${s}px Montserrat` */
  font: (size: number) => string;
  maxWidth: number;
  maxLines: number;
  max: number;
  min: number;
  /** Total height available (lines x size x lineHeight). */
  maxHeight?: number;
  lineHeight?: number;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ').filter((w) => w !== '');
  const lines: string[] = [];
  let line = '';
  const push = (w: string) => {
    // a single word wider than the line is broken between graphemes
    if (ctx.measureText(w).width <= maxWidth) return w;
    let cur = '';
    for (const g of graphemes(w)) {
      if (ctx.measureText(cur + g).width > maxWidth && cur) {
        lines.push(cur);
        cur = g;
      } else cur += g;
    }
    return cur;
  };
  for (const w of words) {
    const tryLine = line ? line + ' ' + w : w;
    if (ctx.measureText(tryLine).width <= maxWidth) line = tryLine;
    else {
      if (line) lines.push(line);
      line = push(w);
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Finds the largest size (max..min) at which the text fits; at `min` the last line is cut with "...". */
export function fitText(ctx: CanvasRenderingContext2D, text: string, o: FitOptions): { size: number; lines: string[] } {
  const lh = o.lineHeight ?? 1.12;
  for (let size = o.max; size >= o.min; size -= Math.max(1, Math.round(size * 0.04))) {
    ctx.font = o.font(size);
    const lines = wrap(ctx, text, o.maxWidth);
    if (lines.length <= o.maxLines && (!o.maxHeight || lines.length * size * lh <= o.maxHeight)) return { size, lines };
  }
  ctx.font = o.font(o.min);
  let maxLines = o.maxLines;
  if (o.maxHeight) maxLines = Math.max(1, Math.min(maxLines, Math.floor(o.maxHeight / (o.min * lh))));
  const lines = wrap(ctx, text, o.maxWidth).slice(0, maxLines);
  lines[lines.length - 1] = ellipsize(ctx, (lines[lines.length - 1] ?? '') + ' \u2026', o.maxWidth);
  return { size: o.min, lines };
}

/** Cuts text (by grapheme) so that it plus "..." fits the width. */
export function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const g = graphemes(text.replace(/ \u2026$/, ''));
  while (g.length && ctx.measureText(g.join('').trimEnd() + '\u2026').width > maxWidth) g.pop();
  return g.join('').trimEnd() + '\u2026';
}

/** Draws prepared lines; y is the top of the first line. Returns the bottom y. */
export function drawLines(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, size: number, opts: { color: string; font: string; align?: CanvasTextAlign; lineHeight?: number; stroke?: { color: string; width: number } }): number {
  const lh = size * (opts.lineHeight ?? 1.12);
  ctx.font = opts.font;
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  let yy = y;
  for (const l of lines) {
    const base = yy + size * 0.86;
    if (opts.stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = opts.stroke.width;
      ctx.strokeStyle = opts.stroke.color;
      ctx.strokeText(l, x, base);
    }
    ctx.fillStyle = opts.color;
    ctx.fillText(l, x, base);
    yy += lh;
  }
  return yy;
}

/** One line of text fitted into a width (shrinks, then cuts with "..."). Draws it and returns the size used. */
export function fitLine(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, o: { font: (s: number) => string; max: number; min: number; maxWidth: number; color: string; align?: CanvasTextAlign }): number {
  let size = o.max;
  ctx.font = o.font(size);
  while (size > o.min && ctx.measureText(text).width > o.maxWidth) {
    size -= 1;
    ctx.font = o.font(size);
  }
  const t = ellipsize(ctx, text, o.maxWidth);
  ctx.fillStyle = o.color;
  ctx.textAlign = o.align ?? 'left';
  ctx.fillText(t, x, y);
  return size;
}

/** A QR code drawn as squares (dark on white with a quiet zone), `size` pixels wide. */
export function drawQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, dark = '#000', light = '#fff'): void {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const total = n + 8;
  const m = size / total;
  ctx.fillStyle = light;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = dark;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(Math.floor(x + (c + 4) * m), Math.floor(y + (r + 4) * m), Math.ceil(m), Math.ceil(m));
}

/** Soft halftone dots, like the site's comic backgrounds. */
export function dots(ctx: CanvasRenderingContext2D, w: number, h: number, color: string, step = 28, r = 3): void {
  ctx.fillStyle = color;
  for (let y = 0; y < h + step; y += step)
    for (let x = (y / step) % 2 ? step / 2 : 0; x < w + step; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
}

export function toBlob(canvas: HTMLCanvasElement, type = 'image/png', q?: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), type, q));
}

/**
 * Draws an image (contained in the box, anchored like drawContain) with its edges faded out, so art that has its own
 * soft background (our dog stickers) blends into any background without a visible rectangle.
 */
export function drawFaded(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, ax = 0.5, ay = 1, fade = 0.22, sides: { l?: boolean; r?: boolean; t?: boolean; b?: boolean } = { l: true, r: true, t: true, b: true }): void {
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = Math.round(img.naturalWidth * s);
  const dh = Math.round(img.naturalHeight * s);
  const off = document.createElement('canvas');
  off.width = dw;
  off.height = dh;
  const o = off.getContext('2d') as CanvasRenderingContext2D;
  o.drawImage(img, 0, 0, dw, dh);
  o.globalCompositeOperation = 'destination-out';
  const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
    const g = o.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = g;
    o.fillRect(rx, ry, rw, rh);
  };
  const fx = dw * fade;
  const fy = dh * fade;
  if (sides.l) edge(0, 0, fx, 0, 0, 0, fx, dh);
  if (sides.r) edge(dw, 0, dw - fx, 0, dw - fx, 0, fx, dh);
  if (sides.t) edge(0, 0, 0, fy, 0, 0, dw, fy);
  if (sides.b) edge(0, dh, 0, dh - fy, 0, dh - fy, dw, fy);
  ctx.drawImage(off, x + (w - dw) * ax, y + (h - dh) * ay);
}
