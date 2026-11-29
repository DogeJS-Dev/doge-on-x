// /x/wow/ : plain sentence -> doge-speak lines -> optional meme card.
import { BODY, COMIC, DISPLAY, dots, drawContain, drawFaded, drawLines, fitLine, fitText, fontsReady, GOLD, INK, loadImage, roundRect } from '../canvas.js';
import { PAGES, wowPost } from '../links.js';
import { dogeSpeak } from '../speak.js';
import { BASE, byId, canCopyImage, clear, copyCanvas, downloadCanvas, el, flashButton, img, setPost } from './common.js';

const W = 1600;
const H = 900;
const input = byId<HTMLTextAreaElement>('say');
const state = byId('say-state');
const go = byId<HTMLButtonElement>('go');
const out = byId('out');
const list = byId('lines');
const shuffle = byId<HTMLButtonElement>('shuffle');
const post = byId<HTMLAnchorElement>('post');
const canvas = byId<HTMLCanvasElement>('card');
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const layoutBox = byId('layouts');

type Layout = 'classic' | 'shout' | 'cool';
let round = 0;
let lines: string[] = [];
let chosen = '';
let layout: Layout = 'classic';
let drawn = 0;

const COLORS = ['#D81B60', '#1E6FD9', '#1B873F', '#E65100', '#7B1FA2', '#00838F'];

function make(): void {
  const r = dogeSpeak(input.value, round);
  state.classList.remove('u-bad');
  if (!r.ok) {
    state.textContent = r.reason;
    state.classList.add('u-bad');
    out.hidden = true;
    return;
  }
  state.textContent = '';
  lines = r.lines;
  if (!lines.includes(chosen)) chosen = lines[0] as string;
  clear(list);
  lines.forEach((l, i) => {
    const id = `line-${i}`;
    const radio = el('input', { type: 'radio', name: 'line', id, value: l });
    radio.checked = l === chosen;
    radio.addEventListener('change', () => {
      chosen = l;
      void render();
    });
    list.append(el('li', {}, radio, el('label', { for: id }, l)));
  });
  out.hidden = false;
  void render();
}

async function render(): Promise<void> {
  if (!chosen) return;
  setPost(post, { text: wowPost(chosen), url: BASE + PAGES.wow });
  const n = ++drawn;
  await fontsReady();
  const art = await Promise.all([loadImage(img('doge.webp')), loadImage(img('dog-shout.webp')), loadImage(img('doge-glasses.png')), loadImage(img('coin.png'))]);
  if (n !== drawn) return;
  const [doge, shout, glasses, coin] = art;
  ctx.clearRect(0, 0, W, H);
  const parts = chosen.split(/(?<=\.)\s+/).filter(Boolean);
  if (layout === 'classic') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#FFF6C9');
    g.addColorStop(1, '#FFE27A');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    dots(ctx, W, H, 'rgba(253,198,6,.35)', 34, 4);
    drawContain(ctx, doge, 520, 150, 560, 750, 0.5, 1);
    // phrases around the doge, in fixed spots
    const slots = [
      { x: 60, y: 90, w: 520 }, { x: 1040, y: 150, w: 500 }, { x: 60, y: 430, w: 440 }, { x: 1110, y: 470, w: 440 },
      { x: 130, y: 720, w: 440 }, { x: 1050, y: 760, w: 480 },
    ];
    parts.slice(0, slots.length).forEach((p, i) => {
      const s = slots[i] as { x: number; y: number; w: number };
      ctx.save();
      ctx.translate(s.x + s.w / 2, s.y);
      ctx.rotate(((i % 3) - 1) * 0.05);
      fitLine(ctx, p, 0, 0, { font: (z) => `700 ${z}px ${COMIC}`, max: 86, min: 34, maxWidth: s.w, color: COLORS[i % COLORS.length] as string, align: 'center' });
      ctx.restore();
    });
  } else if (layout === 'shout') {
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, 0, W, H);
    dots(ctx, W, H, 'rgba(255,255,255,.35)', 30, 4);
    drawFaded(ctx, shout, -20, 250, 860, 650, 0, 1, 0.2, { r: true, t: true });
    // speech bubble
    const bx = 700;
    const by = 90;
    const bw = 840;
    const bh = 560;
    ctx.fillStyle = INK;
    roundRect(ctx, bx + 12, by + 14, bw, bh, 60);
    ctx.fill();
    ctx.fillStyle = '#fff';
    roundRect(ctx, bx, by, bw, bh, 60);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + 60, by + bh - 120);
    ctx.lineTo(bx - 70, by + bh + 30);
    ctx.lineTo(bx + 150, by + bh - 6);
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(bx + 64, by + bh - 116, 84, 100);
    const fit = fitText(ctx, chosen.toUpperCase(), { font: (s) => `900 ${s}px ${DISPLAY}`, maxWidth: bw - 120, maxLines: 5, max: 104, min: 40, maxHeight: bh - 110, lineHeight: 1.04 });
    const total = fit.lines.length * fit.size * 1.04;
    drawLines(ctx, fit.lines, bx + bw / 2, by + (bh - total) / 2, fit.size, { color: INK, font: `900 ${fit.size}px ${DISPLAY}`, align: 'center', lineHeight: 1.04 });
  } else {
    ctx.fillStyle = '#1B1408';
    ctx.fillRect(0, 0, W, H);
    dots(ctx, W, H, 'rgba(253,198,6,.12)', 30, 3);
    const glow = ctx.createRadialGradient(W / 2, H / 2 + 40, 40, W / 2, H / 2 + 40, 420);
    glow.addColorStop(0, 'rgba(253,198,6,.45)');
    glow.addColorStop(1, 'rgba(253,198,6,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    drawContain(ctx, glasses, W / 2 - 230, 250, 460, 480, 0.5, 0.5);
    const top = parts.slice(0, Math.ceil(parts.length / 2)).join(' ');
    const bottom = parts.slice(Math.ceil(parts.length / 2)).join(' ');
    const meme = (t: string, yTop: number) => {
      if (!t) return;
      const f = fitText(ctx, t.toUpperCase(), { font: (s) => `900 ${s}px ${DISPLAY}`, maxWidth: W - 160, maxLines: 2, max: 100, min: 40, maxHeight: 220, lineHeight: 1.02 });
      drawLines(ctx, f.lines, W / 2, yTop, f.size, { color: '#fff', font: `900 ${f.size}px ${DISPLAY}`, align: 'center', lineHeight: 1.02, stroke: { color: '#000', width: Math.max(6, f.size / 9) } });
    };
    meme(top, 40);
    meme(bottom, 690);
    ctx.save();
    ctx.translate(W - 190, 380);
    ctx.rotate(0.2);
    drawContain(ctx, coin, -90, -90, 180, 180, 0.5, 0.5);
    ctx.restore();
  }
  // site mark
  ctx.font = `700 26px ${BODY}`;
  ctx.textAlign = 'left';
  const label = 'dogejs.com/x/wow';
  const pw = ctx.measureText(label).width + 44;
  ctx.fillStyle = layout === 'cool' ? GOLD : INK;
  roundRect(ctx, W - pw - 36, H - 78, pw, 48, 24);
  ctx.fill();
  ctx.fillStyle = layout === 'cool' ? INK : GOLD;
  ctx.fillText(label, W - pw - 36 + 22, H - 45);
}

for (const b of Array.from(layoutBox.querySelectorAll<HTMLButtonElement>('button[data-layout]'))) {
  b.addEventListener('click', () => {
    layout = b.dataset['layout'] as Layout;
    layoutBox.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    void render();
  });
}
go.addEventListener('click', () => {
  round = 0;
  make();
  if (!out.hidden) out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
});
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    go.click();
  }
});
shuffle.addEventListener('click', () => {
  round++;
  chosen = '';
  make();
});
byId('demo').addEventListener('click', () => {
  input.value = 'We launched our tiny coffee shop today and the first customer paid in Dogecoin';
  go.click();
});
byId('download').addEventListener('click', () => void downloadCanvas(canvas, 'such-wow.png'));
const copyBtn = byId<HTMLButtonElement>('copy');
if (!canCopyImage()) copyBtn.hidden = true;
copyBtn.addEventListener('click', async () => flashButton(copyBtn, (await copyCanvas(canvas)) ? 'Copied' : 'Use Download instead', true));
