// /x/price/ : "A coffee is 56 DOGE." as a share image, at the live rate.
import { FIAT_CURRENCIES, fetchQuotes, isFiat, parseManualRate, RATE_SOURCE, type FiatCurrency, type RateQuote } from '../../shared/rate.js';
import { BODY, DISPLAY, drawContain, drawCover, drawLines, fitLine, fitText, fontsReady, GOLD, INK, loadImage, PIXEL, roundRect } from '../canvas.js';
import { PAGES, pricePost } from '../links.js';
import { formatFiat, formatRate, headline, minorToKoinu, parsePriceText, PRESETS, tagline } from '../price.js';
import { isBlockedText, FRIENDLY_REFUSAL } from '../safety.js';
import { BASE, byId, canCopyImage, copyCanvas, downloadCanvas, el, flashButton, img, setPost, wireDialog } from './common.js';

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

let quotes: Partial<Record<FiatCurrency, RateQuote>> | null = null;
let rateFailed = false;
let demoRate = false;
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

/** The rate in use: typed by hand, live, or the demo rate. */
function rate(c: FiatCurrency): { priceE8: bigint; label: string } | null {
  const m = parseManualRate(manual.value);
  if (manual.value.trim() && m) return { priceE8: BigInt(m), label: `${formatRate(BigInt(m), c)} \u00B7 your rate` };
  const q = quotes?.[c];
  if (q) {
    const t = new Date(q.sourceTime ?? q.fetchedAt);
    const when = t.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return { priceE8: BigInt(q.priceE8), label: `${formatRate(BigInt(q.priceE8), c)} \u00B7 ${RATE_SOURCE} \u00B7 ${when}` };
  }
  if (demoRate) {
    const p = c === 'USD' ? 8_000_000n : c === 'EUR' ? 7_400_000n : c === 'GBP' ? 6_300_000n : c === 'CAD' ? 11_200_000n : 12_300_000n;
    return { priceE8: p, label: `${formatRate(p, c)} \u00B7 demo rate, not live` };
  }
  return null;
}

async function draw(head: string, tag: string, small: string): Promise<void> {
  const n = ++drawn;
  await fontsReady();
  const [bg, coin] = await Promise.all([loadImage(img('background.jpg')), loadImage(img('coin.png'))]);
  if (n !== drawn) return;
  ctx.clearRect(0, 0, W, H);
  drawCover(ctx, bg, 0, 0, W, H);
  // the card
  const x = 64;
  const y = 70;
  const w = 960;
  const h = 680;
  ctx.fillStyle = INK;
  roundRect(ctx, x + 14, y + 16, w, h, 44);
  ctx.fill();
  ctx.fillStyle = '#FFFDF4';
  roundRect(ctx, x, y, w, h, 44);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.font = `700 26px ${BODY}`;
  ctx.fillStyle = '#8A5A00';
  ctx.textAlign = 'left';
  ctx.fillText('PRICE IT IN DOGE', x + 64, y + 86);
  const fit = fitText(ctx, head, { font: (s) => `900 ${s}px ${DISPLAY}`, maxWidth: w - 128, maxLines: 4, max: 120, min: 46, maxHeight: 380, lineHeight: 1.04 });
  ctx.font = `700 62px ${PIXEL}`;
  const blockH = fit.lines.length * fit.size * 1.04 + 96;
  const areaTop = y + 112;
  const areaH = h - 112 - 110;
  const top = areaTop + Math.max(0, (areaH - blockH) / 2);
  const bottom = drawLines(ctx, fit.lines, x + 64, top, fit.size, { color: INK, font: `900 ${fit.size}px ${DISPLAY}`, lineHeight: 1.04 });
  fitLine(ctx, tag, x + 64, bottom + 66, { font: (s) => `700 ${s}px ${PIXEL}`, max: 62, min: 30, maxWidth: w - 128, color: '#B07A00' });
  ctx.fillStyle = '#ECE5D0';
  ctx.fillRect(x + 64, y + h - 100, w - 128, 2);
  fitLine(ctx, small, x + 64, y + h - 50, { font: (s) => `600 ${s}px ${BODY}`, max: 26, min: 16, maxWidth: w - 128, color: '#6B5C3E' });
  // coin, tilted, over the card's corner
  ctx.save();
  ctx.translate(x + w - 10, y + 40);
  ctx.rotate(-0.22);
  drawContain(ctx, coin, -110, -110, 220, 220, 0.5, 0.5);
  ctx.restore();
  // site pill
  ctx.font = `700 30px ${BODY}`;
  const label = 'dogejs.com/x/price';
  const pw = ctx.measureText(label).width + 56;
  ctx.fillStyle = INK;
  roundRect(ctx, W - pw - 48, H - 96, pw, 58, 29);
  ctx.fill();
  ctx.fillStyle = GOLD;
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
    whatState.textContent = rateFailed ? 'The live price is not available right now. Set a rate under Advanced, or try the demo.' : 'Getting the live price...';
    actions.hidden = true;
    return;
  }
  const koinu = minorToKoinu(p.minor, r.priceE8);
  const head = headline(p.item, koinu);
  const tag = tagline(koinu);
  whatState.textContent = `${formatFiat(p.minor, p.currency)} is ${head.replace(/^.* (is|are) /, '').replace(/\.$/, '')}.`;
  rateLine.textContent = r.label;
  actions.hidden = false;
  await draw(head, tag, `${formatFiat(p.minor, p.currency)} at ${r.label}`);
  setPost(post, { text: pricePost(head, tag), url: BASE + PAGES.price });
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
byId('download').addEventListener('click', () => void downloadCanvas(canvas, 'price-in-doge.png'));
const copyBtn = byId<HTMLButtonElement>('copy');
if (!canCopyImage()) copyBtn.hidden = true;
copyBtn.addEventListener('click', async () => flashButton(copyBtn, (await copyCanvas(canvas)) ? 'Copied' : 'Use Download instead', true));
byId('demo').addEventListener('click', () => {
  if (!quotes) demoRate = true;
  what.value = (PRESETS[0] as { text: string }).text;
  void update();
});
wireDialog(byId<HTMLDialogElement>('adv-modal'), [byId('adv-open')]);

void (async () => {
  quotes = await fetchQuotes((u, i) => fetch(u, i));
  rateFailed = !quotes;
  void update();
})();
void update();
