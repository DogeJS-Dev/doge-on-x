// /x/price/ : "A coffee is 56 DOGE." as a share image, at the live rate.
import { FIAT_CURRENCIES, fetchQuotes, isFiat, parseManualRate, RATE_SOURCE, type FiatCurrency, type RateQuote } from '../../shared/rate.js';
import { BODY, DISPLAY, dots, drawContain, drawCover, drawLines, fitLine, fitText, fontsReady, GOLD, INK, loadImage, PIXEL, roundRect } from '../canvas.js';
import { PAGES, pricePost } from '../links.js';
import { formatFiat, formatRate, friendlyDoge, headline, minorToKoinu, parsePriceText, PRESETS, tagline } from '../price.js';
import { isBlockedText, FRIENDLY_REFUSAL } from '../safety.js';
import { BASE, byId, el, img, meterText, setPost, store, wireDialog, wireImageButtons } from './common.js';

const W = 1600;
const H = 900;
const what = byId<HTMLInputElement>('what');
const whatState = byId('what-state');
const canvas = byId<HTMLCanvasElement>('card');
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const rateLine = byId('rate-line');
const post = byId<HTMLAnchorElement>('post');
const curSel = byId<HTMLSelectElement>('currency');
const manual = byId<HTMLInputElement>('manual-rate');
const manualState = byId('manual-state');
const actions = byId('actions');
const meter = byId('post-meter');

let quotes: Partial<Record<FiatCurrency, RateQuote>> | null = null;
let rateFailed = false;
let drawn = 0;

for (const c of FIAT_CURRENCIES) curSel.append(el('option', { value: c }, c));
const presetBox = byId('presets');
for (const p of PRESETS) {
  const b = el('button', { type: 'button', class: 'u-chip xk-chip' }, p.label);
  b.addEventListener('click', () => {
    what.value = p.text;
    void update();
  });
  presetBox.append(b);
}

function currency(): FiatCurrency {
  return isFiat(curSel.value) ? curSel.value : 'USD';
}

/** The rate in use: typed by hand or live. */
function rate(c: FiatCurrency): { priceE8: bigint; label: string } | null {
  const m = parseManualRate(manual.value);
  if (manual.value.trim() && m) return { priceE8: BigInt(m), label: `${formatRate(BigInt(m), c)} \u00B7 your rate` };
  const q = quotes?.[c];
  if (q) {
    const t = new Date(q.sourceTime ?? q.fetchedAt);
    const when = t.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return { priceE8: BigInt(q.priceE8), label: `${formatRate(BigInt(q.priceE8), c)} \u00B7 ${RATE_SOURCE} \u00B7 ${when}` };
  }
  return null;
}

type Look = 'photo' | 'night' | 'gold';
type Layout = 'card' | 'big';
let look: Look = 'photo';
let layout: Layout = 'card';
interface Parts { head: string; item: string; amount: string; tag: string; small: string }
const LOOKS: Record<Look, { bg: string | null; dot: string; card: string; ink: string; sub: string; tag: string; rule: string }> = {
  photo: { bg: null, dot: '', card: '#FFFDF4', ink: INK, sub: '#8A5A00', tag: '#B07A00', rule: '#ECE5D0' },
  night: { bg: '#1B1408', dot: 'rgba(253,198,6,.14)', card: '#2A200F', ink: '#FFFFFF', sub: GOLD, tag: GOLD, rule: '#4A3B1A' },
  gold: { bg: GOLD, dot: 'rgba(255,255,255,.38)', card: '#FFFDF4', ink: INK, sub: '#8A5A00', tag: '#B07A00', rule: '#ECE5D0' },
};

async function draw(s: Parts): Promise<void> {
  const n = ++drawn;
  await fontsReady();
  const [bg, coin] = await Promise.all([loadImage(img('background.jpg')), loadImage(img('coin.png'))]);
  if (n !== drawn) return;
  const L = LOOKS[look];
  ctx.clearRect(0, 0, W, H);
  if (L.bg) {
    ctx.fillStyle = L.bg;
    ctx.fillRect(0, 0, W, H);
    dots(ctx, W, H, L.dot, 34, 4);
  } else drawCover(ctx, bg, 0, 0, W, H);
  const x = 64;
  const y = 70;
  const w = layout === 'card' ? 960 : W - 128;
  const h = 680;
  const cardInk = look === 'night' ? '#000' : INK;
  if (layout === 'card') {
    ctx.fillStyle = cardInk;
    roundRect(ctx, x + 14, y + 16, w, h, 44);
    ctx.fill();
    ctx.fillStyle = L.card;
    roundRect(ctx, x, y, w, h, 44);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = look === 'night' ? GOLD : INK;
    ctx.stroke();
    ctx.font = `700 26px ${BODY}`;
    ctx.fillStyle = L.sub;
    ctx.textAlign = 'left';
    ctx.fillText('PRICE IT IN DOGE', x + 64, y + 86);
    const fit = fitText(ctx, s.head, { font: (z) => `900 ${z}px ${DISPLAY}`, maxWidth: w - 128, maxLines: 4, max: 120, min: 46, maxHeight: 380, lineHeight: 1.04 });
    const blockH = fit.lines.length * fit.size * 1.04 + 96;
    const areaTop = y + 112;
    const areaH = h - 112 - 110;
    const top = areaTop + Math.max(0, (areaH - blockH) / 2);
    const bottom = drawLines(ctx, fit.lines, x + 64, top, fit.size, { color: L.ink, font: `900 ${fit.size}px ${DISPLAY}`, lineHeight: 1.04 });
    fitLine(ctx, s.tag, x + 64, bottom + 66, { font: (z) => `700 ${z}px ${PIXEL}`, max: 62, min: 30, maxWidth: w - 128, color: L.tag });
    ctx.fillStyle = L.rule;
    ctx.fillRect(x + 64, y + h - 100, w - 128, 2);
    fitLine(ctx, s.small, x + 64, y + h - 50, { font: (z) => `600 ${z}px ${BODY}`, max: 26, min: 16, maxWidth: w - 128, color: look === 'night' ? '#E8DCB8' : '#6B5C3E' });
    ctx.save();
    ctx.translate(x + w - 10, y + 40);
    ctx.rotate(-0.22);
    drawContain(ctx, coin, -110, -110, 220, 220, 0.5, 0.5);
    ctx.restore();
  } else {
    // big number: the amount fills the picture
    const col = look === 'night' ? '#FFFFFF' : INK;
    ctx.textAlign = 'center';
    const itemTxt = s.item ? s.item : 'That is';
    fitLine(ctx, itemTxt.toUpperCase(), W / 2, 190, { font: (z) => `800 ${z}px ${BODY}`, max: 64, min: 28, maxWidth: W - 360, color: look === 'night' ? GOLD : '#6B4A00', align: 'center' });
    const big = fitText(ctx, s.amount, { font: (z) => `900 ${z}px ${DISPLAY}`, maxWidth: W - 200, maxLines: 1, max: 360, min: 90, maxHeight: 400, lineHeight: 1 });
    drawLines(ctx, big.lines, W / 2, 230, big.size, { color: col, font: `900 ${big.size}px ${DISPLAY}`, align: 'center', lineHeight: 1 });
    ctx.font = `900 96px ${DISPLAY}`;
    ctx.fillStyle = look === 'night' ? GOLD : INK;
    ctx.fillText('DOGE', W / 2, 230 + big.size * 1.0 + 96);
    fitLine(ctx, s.tag, W / 2, H - 150, { font: (z) => `700 ${z}px ${PIXEL}`, max: 58, min: 28, maxWidth: W - 300, color: look === 'night' ? GOLD : '#7A5300', align: 'center' });
    fitLine(ctx, s.small, W / 2, H - 100, { font: (z) => `600 ${z}px ${BODY}`, max: 28, min: 16, maxWidth: W - 300, color: look === 'night' ? '#E8DCB8' : '#4A3B1A', align: 'center' });
    ctx.save();
    ctx.translate(W - 180, 170);
    ctx.rotate(0.2);
    drawContain(ctx, coin, -100, -100, 200, 200, 0.5, 0.5);
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.font = `700 30px ${BODY}`;
  const label = 'dogejs.com/x/price';
  const pw = ctx.measureText(label).width + 56;
  ctx.fillStyle = look === 'night' ? GOLD : INK;
  roundRect(ctx, W - pw - 48, H - 96, pw, 58, 29);
  ctx.fill();
  ctx.fillStyle = look === 'night' ? INK : GOLD;
  ctx.fillText(label, W - pw - 48 + 28, H - 56);
}

async function update(): Promise<void> {
  const c = currency();
  const text = what.value;
  whatState.classList.remove('u-bad');
  const p = parsePriceText(text, c);
  if (!text.trim()) {
    whatState.textContent = 'Type a thing and its price, or pick one below.';
    actions.hidden = true;
    return;
  }
  if (isBlockedText(text)) {
    whatState.textContent = FRIENDLY_REFUSAL;
    whatState.classList.add('u-bad');
    actions.hidden = true;
    return;
  }
  if (!p) {
    whatState.textContent = 'Add a price, like "a coffee, $4.50".';
    actions.hidden = true;
    return;
  }
  const r = rate(p.currency);
  if (!r) {
    whatState.textContent = rateFailed ? 'The live price is not available right now. Set a rate under Advanced, or type a rate.' : 'Getting the live price...';
    actions.hidden = true;
    return;
  }
  const koinu = minorToKoinu(p.minor, r.priceE8);
  const head = headline(p.item, koinu);
  const tag = tagline(koinu);
  const amount = friendlyDoge(koinu);
  whatState.textContent = `Read as ${formatFiat(p.minor, p.currency)} (${p.currency}) ${p.item ? 'for \u201C' + p.item + '\u201D' : ''}: ${amount} DOGE.`.replace(/\s+:/, ':');
  rateLine.textContent = r.label;
  actions.hidden = false;
  const postText = pricePost(head, tag);
  const m = meterText(postText, 1);
  meter.textContent = `Post: ${m.text}`;
  setPost(post, { text: postText, url: BASE + PAGES.price });
  await draw({ head, item: p.item ? p.item.charAt(0).toUpperCase() + p.item.slice(1) : '', amount, tag, small: `${formatFiat(p.minor, p.currency)} at ${r.label}` });
}

let timer = 0;
what.addEventListener('input', () => {
  clearTimeout(timer);
  timer = window.setTimeout(() => void update(), 120);
});
curSel.addEventListener('change', () => void update());
manual.addEventListener('input', () => {
  const v = manual.value.trim();
  manualState.classList.remove('u-ok', 'u-bad');
  if (!v) manualState.textContent = 'Leave empty to use the live price.';
  else if (parseManualRate(v)) {
    manualState.textContent = `Using ${formatRate(BigInt(parseManualRate(v) as string), currency())}.`;
    manualState.classList.add('u-ok');
  } else {
    manualState.textContent = 'Type the price of 1 DOGE, like 0.08.';
    manualState.classList.add('u-bad');
  }
  void update();
});
wireImageButtons(byId<HTMLButtonElement>('download'), byId<HTMLButtonElement>('copy'), canvas, 'price-in-doge.png');
for (const [group, set] of [['looks', (v: string) => (look = v as Look)], ['layouts', (v: string) => (layout = v as Layout)]] as const) {
  const btns = Array.from(byId(group).querySelectorAll<HTMLButtonElement>('button[data-v]'));
  for (const b of btns)
    b.addEventListener('click', () => {
      set(b.dataset['v'] as string);
      btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      store.set('dogejs.x.price.look', JSON.stringify({ look, layout }));
      void update();
    });
}
try {
  const s = JSON.parse(store.get('dogejs.x.price.look') ?? 'null') as { look?: Look; layout?: Layout } | null;
  if (s?.look && s.look in LOOKS) look = s.look;
  if (s?.layout === 'card' || s?.layout === 'big') layout = s.layout;
  for (const [g, v] of [['looks', look], ['layouts', layout]] as const) byId(g).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset['v'] === v)));
} catch {
  /* defaults */
}
byId('rate-own').addEventListener('click', () => {
  byId<HTMLButtonElement>('adv-open').click();
  manual.focus();
});
wireDialog(byId<HTMLDialogElement>('adv-modal'), [byId('adv-open')]);

void (async () => {
  quotes = await fetchQuotes((u, i) => fetch(u, i));
  rateFailed = !quotes;
  void update();
})();
void update();
