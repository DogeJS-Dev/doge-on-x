// /x/giveaway/ : lock a seed, paste the entries, draw, reveal. Anyone can re-run it. No payments are made here.
import { BODY, DISPLAY, dots, drawContain, drawFaded, fitLine, fontsReady, GOLD, INK, loadImage, roundRect } from '../canvas.js';
import { dogeDecimal, parseDoge, payoutCsv } from '../csv.js';
import { commitment, decodeCheck, draw, encodeCheck, isSeed, listFingerprint, newSeed, parseEntries, revealMatches, type DrawResult, type Entry } from '../draw.js';
import { lockPost, PAGES, winnersPost } from '../links.js';
import { BASE, byId, clear, copyWithFlash, downloadCanvas, downloadText, el, img, setPost, wireDialog } from './common.js';

const W = 1600;
const H = 900;
const listIn = byId<HTMLTextAreaElement>('entries');
const listState = byId('entries-state');
const countIn = byId<HTMLInputElement>('count');
const lockBtn = byId<HTMLButtonElement>('lock');
const drawBtn = byId<HTMLButtonElement>('draw');
const lockBox = byId('lock-box');
const lockOut = byId<HTMLInputElement>('lock-out');
const lockPostA = byId<HTMLAnchorElement>('lock-post');
const result = byId('result');
const winnersOl = byId('winners');
const seedOut = byId<HTMLInputElement>('seed-out');
const postA = byId<HTMLAnchorElement>('post');
const canvas = byId<HTMLCanvasElement>('card');
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
const payBox = byId('pay-box');
const amountIn = byId<HTMLInputElement>('amount');
const amountState = byId('amount-state');

let seed = '';
let entries: Entry[] = [];
let last: DrawResult | null = null;

const STORE = 'dogejs.x.giveaway.seed';
function saveSeed(): void {
  try {
    sessionStorage.setItem(STORE, seed);
  } catch {
    /* memory only */
  }
}

function readList(): void {
  const p = parseEntries(listIn.value);
  entries = p.entries;
  listState.classList.remove('u-ok', 'u-bad');
  if (!listIn.value.trim()) listState.textContent = 'One @name or Dogecoin address per line. You can paste whole replies: names are picked out.';
  else {
    const bits = [`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`];
    if (p.duplicates) bits.push(`${p.duplicates} repeated, counted once`);
    if (p.invalid.length) bits.push(`${p.invalid.length} line${p.invalid.length === 1 ? '' : 's'} skipped (no name or address): ${p.invalid.slice(0, 3).join(', ')}`);
    listState.textContent = bits.join('. ') + '.';
    if (entries.length) listState.classList.add('u-ok');
  }
  sync();
}

function count(): number {
  const n = Number(countIn.value);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : 0;
}

function sync(): void {
  drawBtn.disabled = !(seed && entries.length > 0 && count() > 0);
  byId('draw-hint').textContent = !seed ? 'Lock the draw first.' : !entries.length ? 'Paste the entries.' : !count() ? 'Choose 1 to 100 winners.' : '';
}

function lock(s: string): void {
  seed = s;
  saveSeed();
  const c = commitment(seed);
  lockOut.value = c;
  lockBox.hidden = false;
  lockBtn.textContent = 'Locked';
  lockBtn.disabled = true;
  setPost(lockPostA, { text: lockPost(c, entries.length || null), url: BASE + PAGES.giveaway });
  sync();
}

const short = (e: Entry): string => (e.kind === 'address' ? `${e.id.slice(0, 8)}\u2026${e.id.slice(-6)}` : e.id);

async function drawCard(r: DrawResult): Promise<void> {
  await fontsReady();
  const [cheer, coin] = await Promise.all([loadImage(img('dog-cheer.webp')), loadImage(img('coin.png'))]);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#FFF6D6';
  ctx.fillRect(0, 0, W, H);
  dots(ctx, W, H, 'rgba(253,198,6,.4)', 34, 4);
  // confetti
  const conf = ['#D81B60', '#1E6FD9', '#1B873F', '#E65100', '#7B1FA2', GOLD];
  for (let i = 0; i < 34; i++) {
    const x = 1060 + ((i * 337) % (W - 1080));
    const y = 16 + ((i * 191) % 250);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i);
    ctx.fillStyle = conf[i % conf.length] as string;
    ctx.fillRect(-9, -4, 18, 8);
    ctx.restore();
  }
  drawFaded(ctx, cheer, 940, 260, 700, 640, 1, 1, 0.2, { l: true, t: true });
  ctx.save();
  ctx.translate(1430, 210);
  ctx.rotate(0.2);
  drawContain(ctx, coin, -95, -95, 190, 190, 0.5, 0.5);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.font = `900 92px ${DISPLAY}`;
  ctx.fillStyle = INK;
  ctx.fillText('Giveaway winners', 80, 150);
  const shown = r.winners.slice(0, 10);
  const cols = shown.length > 5 ? 2 : 1;
  const colW = cols === 2 ? 440 : 820;
  const rows = Math.min(5, shown.length);
  const rowH = cols === 2 ? 96 : rows <= 3 ? 124 : 104;
  const boxH = rowH - 20;
  const top0 = 210 + Math.max(0, (5 * 104 - rows * rowH) / 2);
  shown.forEach((w, i) => {
    const col = cols === 2 ? Math.floor(i / 5) : 0;
    const row = cols === 2 ? i % 5 : i;
    const x = 80 + col * (colW + 24);
    const y = top0 + row * rowH;
    ctx.fillStyle = INK;
    roundRect(ctx, x + 6, y + 8, colW, boxH, 22);
    ctx.fill();
    ctx.fillStyle = '#fff';
    roundRect(ctx, x, y, colW, boxH, 22);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const r0 = boxH * 0.32;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(x + 20 + r0, y + boxH / 2, r0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = `800 ${Math.round(r0 * 1.1)}px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x + 20 + r0, y + boxH / 2 + r0 * 0.4);
    ctx.textAlign = 'left';
    fitLine(ctx, short(w), x + 40 + r0 * 2, y + boxH / 2 + boxH * 0.17, { font: (s) => `700 ${s}px ${BODY}`, max: Math.round(boxH * 0.48), min: 20, maxWidth: colW - 70 - r0 * 2, color: INK });
  });
  if (r.winners.length > shown.length) fitLine(ctx, `and ${r.winners.length - shown.length} more`, 80, top0 + rows * rowH + 30, { font: (s) => `700 ${s}px ${BODY}`, max: 34, min: 20, maxWidth: 800, color: '#6B5C3E' });
  ctx.textAlign = 'left';
  fitLine(ctx, `Fair draw from ${entries.length} entries. Seed fingerprint ${r.commit.slice(0, 16)}\u2026  \u00B7  check it at dogejs.com/x/giveaway`, 80, H - 50, { font: (s) => `600 ${s}px ${BODY}`, max: 26, min: 16, maxWidth: 1000, color: '#6B5C3E' });
}

function showResult(r: DrawResult): void {
  last = r;
  clear(winnersOl);
  for (const w of r.winners) winnersOl.append(el('li', {}, el('code', {}, w.id)));
  seedOut.value = seed;
  const check = `${BASE}${PAGES.giveaway}#${encodeCheck(seed, r.winners.length, r.listHash)}`;
  byId<HTMLInputElement>('check-out').value = check;
  setPost(postA, { text: winnersPost(r.winners.map(short), r.commit), url: check });
  const addrs = r.winners.filter((w) => w.kind === 'address');
  payBox.hidden = addrs.length === 0;
  byId('pay-note').textContent = addrs.length === r.winners.length ? '' : `${addrs.length} of ${r.winners.length} winners gave an address; the file lists only those.`;
  result.hidden = false;
  void drawCard(r);
}

lockBtn.addEventListener('click', () => lock(newSeed()));
drawBtn.addEventListener('click', () => {
  if (drawBtn.disabled) return;
  showResult(draw(seed, entries, count()));
  result.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  byId('h-res').focus({ preventScroll: true });
});
listIn.addEventListener('input', () => {
  readList();
  if (seed) setPost(lockPostA, { text: lockPost(commitment(seed), entries.length || null), url: BASE + PAGES.giveaway });
});
countIn.addEventListener('input', sync);
byId('copy-lock').addEventListener('click', (e) => void copyWithFlash(e.currentTarget as HTMLElement, lockOut.value));
byId('copy-seed').addEventListener('click', (e) => void copyWithFlash(e.currentTarget as HTMLElement, seedOut.value));
byId('copy-check').addEventListener('click', (e) => void copyWithFlash(e.currentTarget as HTMLElement, byId<HTMLInputElement>('check-out').value));
byId('dl-card').addEventListener('click', () => void downloadCanvas(canvas, 'giveaway-winners.png'));
byId('dl-csv').addEventListener('click', () => {
  const k = parseDoge(amountIn.value);
  amountState.classList.remove('u-bad');
  if (!k || !last) {
    amountState.textContent = 'Type the amount each winner gets, at least 0.01 DOGE.';
    amountState.classList.add('u-bad');
    return;
  }
  const rows = last.winners.filter((w) => w.kind === 'address').map((w, i) => ({ address: w.id, koinu: k, label: `Giveaway winner ${i + 1}` }));
  downloadText('giveaway-payout.csv', payoutCsv(rows));
  amountState.textContent = `Saved: ${rows.length} rows of ${dogeDecimal(k)} DOGE. Open it in the wallet's Pay many to review and send.`;
});
byId('demo').addEventListener('click', () => {
  listIn.value = ['@shibe_fan_01', '@moon_baker', '@very_coffee', '@such_pixel', '@wow_garden', '@doge_knits', '@rocket_rita', '@much_music', '@tiny_tipper', '@plant_doge', '@bark_bytes', '@sunny_shibe'].join('\n');
  readList();
  if (!seed) lock(newSeed());
  countIn.value = '3';
  sync();
});
const adv = wireDialog(byId<HTMLDialogElement>('adv-modal'), [byId('adv-open')]);

/* Check a draw: seed (and count) from the link or typed in Advanced, list pasted on the page. */
const checkSeed = byId<HTMLInputElement>('check-seed');
const checkState = byId('check-state');
function runCheck(s: string, n: number, prefix: string | null, commitText: string): void {
  checkState.classList.remove('u-ok', 'u-bad');
  if (!isSeed(s)) {
    checkState.textContent = 'The seed is 64 characters, 0-9 and a-f.';
    checkState.classList.add('u-bad');
    return;
  }
  if (!entries.length) {
    checkState.textContent = 'Paste the same list of entries on the page first.';
    checkState.classList.add('u-bad');
    return;
  }
  const lines: string[] = [];
  const fp = listFingerprint(entries);
  if (prefix && !fp.startsWith(prefix)) lines.push('The list is not the same as the one used for this draw (its fingerprint differs), so the winners will differ.');
  const c = commitText.trim().toLowerCase();
  if (c) lines.push(revealMatches(s, c) ? 'The seed matches the fingerprint that was posted first.' : 'The seed does NOT match that fingerprint.');
  else lines.push(`Fingerprint of this seed: ${commitment(s).slice(0, 16)}\u2026 Compare it with the one that was posted first.`);
  seed = s;
  countIn.value = String(n);
  const r = draw(s, entries, n);
  lines.push(`Winners: ${r.winners.map((w) => w.id).join(', ')}.`);
  checkState.textContent = lines.join(' ');
  checkState.classList.add(prefix && !fp.startsWith(prefix) ? 'u-bad' : 'u-ok');
  showResult(r);
}
byId('check-run').addEventListener('click', () => {
  adv.close();
  runCheck(checkSeed.value.trim().toLowerCase(), Math.max(1, Math.min(100, Number(byId<HTMLInputElement>('check-count').value) || 1)), null, byId<HTMLInputElement>('check-commit').value);
});

const linked = decodeCheck(location.hash);
if (linked) {
  byId('check-banner').hidden = false;
  byId('check-banner-text').textContent = `Checking a draw of ${linked.count} winner${linked.count === 1 ? '' : 's'}. Paste the list of entries below, then press Check.`;
  lockBtn.hidden = true;
  byId('lock-step').hidden = true;
  drawBtn.textContent = 'Check the draw';
  drawBtn.disabled = false;
  drawBtn.replaceWith(drawBtn.cloneNode(true));
  byId('draw').addEventListener('click', () => runCheck(linked.seed, linked.count, linked.listPrefix, ''));
} else {
  try {
    const s = sessionStorage.getItem(STORE);
    if (s && isSeed(s)) lock(s);
  } catch {
    /* none */
  }
}
readList();
