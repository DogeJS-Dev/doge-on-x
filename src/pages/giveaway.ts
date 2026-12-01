// /x/giveaway/ : lock a seed, paste the entries, draw, reveal. Anyone can re-run it. No payments are made here.
import { BODY, DISPLAY, dots, drawContain, drawFaded, fitLine, fontsReady, GOLD, INK, loadImage, roundRect } from '../canvas.js';
import { dogeDecimal, parseDoge, payoutCsv } from '../csv.js';
import { commitment, decodeCheck, draw, encodeCheck, isSeed, newSeed, parseEntries, verifyDraw, type DrawResult, type Entry } from '../draw.js';
import { lockPost, PAGES, winnersPost } from '../links.js';
import { pushRecent, readRecent } from '../saved.js';
import { BASE, byId, clear, copyWithFlash, downloadText, el, flashButton, img, setPost, store, wireImageButtons } from './common.js';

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
let mode: 'run' | 'verify' = 'run';

const STORE = 'dogejs.x.giveaway.seed';
const SAVED = 'dogejs.x.giveaway.saved';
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
  const notes = byId('entries-notes');
  clear(notes);
  const ent = byId('entrants');
  if (!listIn.value.trim()) {
    listState.textContent = 'One X username (with @) or Dogecoin address per line. You can paste whole replies: names are picked out.';
    ent.textContent = '';
  } else {
    ent.textContent = `${entries.length} ${entries.length === 1 ? 'entrant' : 'entrants'}`;
    listState.textContent = entries.length ? 'Each name or address counts once.' : 'No names or addresses found yet.';
    if (entries.length) listState.classList.add('u-ok');
    else listState.classList.add('u-bad');
    if (p.duplicates) notes.append(el('li', {}, `${p.duplicates} repeated ${p.duplicates === 1 ? 'entry' : 'entries'} counted once.`));
    if (p.blanks) notes.append(el('li', {}, `${p.blanks} blank ${p.blanks === 1 ? 'line' : 'lines'} ignored.`));
    if (p.invalidCount) notes.append(el('li', { class: 'is-bad' }, `${p.invalidCount} ${p.invalidCount === 1 ? 'line has' : 'lines have'} no name or address and ${p.invalidCount === 1 ? 'was' : 'were'} skipped: `, el('span', { class: 'xk-skipped' }, p.invalid.slice(0, 3).join(' | '))));
  }
  sync();
}

function count(): number {
  const n = Number(countIn.value);
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : 0;
}

function sync(): void {
  drawBtn.disabled = !(seed && entries.length > 0 && count() > 0);
  byId('draw-hint').textContent = !seed ? 'Lock the draw first.' : !entries.length ? 'Paste the entries.' : !count() ? 'Choose 1 to 100 winners.' : entries.length < count() ? `Only ${entries.length} entries: all of them will win.` : '';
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

async function drawCard(r: DrawResult, each = ''): Promise<void> {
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
  if (each) fitLine(ctx, each, 84, 190, { font: (s) => `800 ${s}px ${BODY}`, max: 34, min: 20, maxWidth: 780, color: '#8A5A00' });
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


const eachText = (): string => {
  const k = parseDoge(amountIn.value);
  return k ? `${dogeDecimal(k)} DOGE each` : '';
};

function showResult(r: DrawResult, title = 'The winners'): void {
  last = r;
  byId('res-title').textContent = title;
  clear(winnersOl);
  for (const w of r.winners) winnersOl.append(el('li', {}, el('code', {}, w.id)));
  seedOut.value = seed;
  const check = `${BASE}${PAGES.giveaway}#${encodeCheck(seed, r.winners.length, r.listHash)}`;
  byId<HTMLInputElement>('check-out').value = check;
  setPost(postA, { text: winnersPost(r.winners.map(short), r.commit), url: check });
  const addrs = r.winners.filter((w) => w.kind === 'address');
  payBox.hidden = addrs.length === 0;
  byId('pay-note').textContent = addrs.length === r.winners.length ? '' : `${addrs.length} of ${r.winners.length} winners gave an address; the file lists only those.`;
  const k = parseDoge(amountIn.value);
  const total = byId('total');
  total.hidden = !k;
  if (k) total.textContent = `${r.winners.length} ${r.winners.length === 1 ? 'winner' : 'winners'} x ${dogeDecimal(k)} DOGE = ${dogeDecimal(k * BigInt(r.winners.length))} DOGE in all`;
  result.hidden = false;
  void drawCard(r, eachText());
}

/* ---------- saved draws (this device only) ---------- */
interface SavedDraw { t: number; seed: string; n: number; entries: number; list: string; winners: string[] }
const isSaved = (x: unknown): x is SavedDraw => {
  const s = x as SavedDraw;
  return !!s && typeof s === 'object' && typeof s.t === 'number' && isSeed(s.seed) && Number.isInteger(s.n) && Array.isArray(s.winners) && /^[0-9a-f]{16}$/.test(s.list);
};
function paintSaved(): void {
  const items = readRecent(store.get(SAVED), isSaved, 10);
  byId('saved-box').hidden = items.length === 0;
  const ul = byId('saved');
  clear(ul);
  for (const s of items) {
    const del = el('button', { type: 'button', class: 'ap-textbtn' }, 'Delete');
    del.addEventListener('click', () => {
      store.set(SAVED, JSON.stringify(items.filter((x) => x !== s)));
      paintSaved();
    });
    ul.append(el('li', {},
      el('div', {}, el('b', {}, `${s.n} ${s.n === 1 ? 'winner' : 'winners'} from ${s.entries}`), el('small', {}, ` ${new Date(s.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`)),
      el('div', { class: 'xk-sv-w' }, s.winners.slice(0, 3).join(' ') + (s.winners.length > 3 ? ` and ${s.winners.length - 3} more` : '')),
      el('div', { class: 'u-row' }, el('a', { class: 'ap-textbtn', href: `#c~${s.seed}~${s.n}~${s.list}` }, 'Open the check'), del)));
  }
}
function saveDraw(r: DrawResult): void {
  const item: SavedDraw = { t: Date.now(), seed, n: r.winners.length, entries: entries.length, list: r.listHash.slice(0, 16), winners: r.winners.map(short) };
  store.set(SAVED, JSON.stringify(pushRecent(readRecent(store.get(SAVED), isSaved, 10), item, (x) => x.seed + x.list + x.n, 10)));
  paintSaved();
}

lockBtn.addEventListener('click', () => lock(newSeed()));
drawBtn.addEventListener('click', () => {
  if (drawBtn.disabled) return;
  const r = draw(seed, entries, count());
  showResult(r);
  saveDraw(r);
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
wireImageButtons(byId<HTMLButtonElement>('dl-card'), null, canvas, 'giveaway-winners.png');
amountIn.addEventListener('input', () => {
  amountState.classList.remove('u-bad', 'u-ok');
  const v = amountIn.value.trim();
  if (!v) amountState.textContent = '';
  else if (parseDoge(v)) amountState.textContent = '';
  else {
    amountState.textContent = 'Type the amount each winner gets, at least 0.01 DOGE, like 25.';
    amountState.classList.add('u-bad');
  }
  if (last) showResult(last, byId('res-title').textContent ?? 'The winners');
});
byId('dl-csv').addEventListener('click', (e) => {
  const b = e.currentTarget as HTMLElement;
  const k = parseDoge(amountIn.value);
  const st = byId('pay-state');
  st.classList.remove('u-bad');
  if (!k || !last) {
    st.textContent = 'Type the amount each winner gets (DOGE each, in step 3), at least 0.01 DOGE.';
    st.classList.add('u-bad');
    amountIn.focus();
    return;
  }
  const rows = last.winners.filter((w) => w.kind === 'address').map((w, i) => ({ address: w.id, koinu: k, label: `Giveaway winner ${i + 1}` }));
  downloadText('giveaway-payout.csv', payoutCsv(rows));
  flashButton(b, 'Saved', true);
  st.textContent = `Saved: ${rows.length} rows of ${dogeDecimal(k)} DOGE. Open it in the wallet's Pay many to review and send.`;
});
byId('saved-clear').addEventListener('click', () => {
  store.del(SAVED);
  paintSaved();
});

/* ---------- modes ---------- */
function setMode(m: 'run' | 'verify'): void {
  mode = m;
  byId('mode').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset['mode'] === m)));
  const v = m === 'verify';
  byId('lock-step').hidden = v;
  byId('run-bottom').hidden = v;
  byId('verify-box').hidden = !v;
  byId('two').hidden = v;
  byId('n-entries').textContent = v ? '1' : '2';
  byId('t-entries').textContent = v ? 'Paste the same list of entries' : 'Paste the entries';
  byId('check-state').textContent = '';
}
byId('mode').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset['mode'] as 'run' | 'verify')));

const checkSeed = byId<HTMLInputElement>('check-seed');
const checkState = byId('check-state');
let linkedPrefix: string | null = null;
function verdict(kind: 'ok' | 'bad', head: string, lines: string[]): void {
  clear(checkState);
  checkState.className = `xk-verdict is-${kind}`;
  checkState.append(el('h3', {}, head), ...lines.map((l) => el('p', {}, l)));
  checkState.focus({ preventScroll: false });
}
function runCheck(s: string, n: number, prefix: string | null, commitText: string, announced: string): void {
  const v = verifyDraw({ seed: s, entries, count: n, commit: commitText, listPrefix: prefix ?? '' });
  if (!v.ok) {
    verdict('bad', 'Cannot check yet', [v.reason === 'no_entries' ? 'Paste the same list of entries above first.' : v.reason === 'bad_count' ? 'Choose 1 to 100 winners.' : 'The secret number is 64 characters: 0-9 and a-f.']);
    return;
  }
  const lines: string[] = [];
  let bad = false;
  if (v.listMatches === false) {
    bad = true;
    lines.push('The list is not the same as the one used for this draw (its fingerprint differs), so the winners will differ.');
  } else if (v.listMatches) lines.push('The list matches the one used for the draw.');
  if (v.commitMatches === false) {
    bad = true;
    lines.push('The secret number does NOT match the fingerprint that was posted first.');
  } else if (v.commitMatches) lines.push('The secret number matches the fingerprint that was posted first.');
  else lines.push(`Fingerprint of this number: ${v.commit.slice(0, 16)}\u2026 Compare it with the one posted before the draw.`);
  const got = v.winners.map((w) => w.id);
  lines.push(`Winners from this draw: ${got.join(', ')}.`);
  const ann = parseEntries(announced).entries.map((e) => e.id);
  if (ann.length) {
    const same = ann.length === got.length && ann.every((a, i) => a === got[i]);
    const sameSet = ann.length === got.length && ann.every((a) => got.includes(a));
    if (!same && !sameSet) bad = true;
    lines.push(same ? 'These are the winners that were announced, in the same order.' : sameSet ? 'Same winners as announced (in another order).' : 'These are NOT the winners that were announced.');
  }
  seed = s;
  countIn.value = String(n);
  verdict(bad ? 'bad' : 'ok', bad ? 'Something does not match' : 'The draw checks out', lines);
  showResult({ winners: v.winners, listHash: v.listHash, commit: v.commit }, 'Winners of the checked draw');
}
byId('check-run').addEventListener('click', () => runCheck(checkSeed.value.trim().toLowerCase(), Math.max(1, Math.min(100, Number(byId<HTMLInputElement>('check-count').value) || 1)), linkedPrefix, byId<HTMLInputElement>('check-commit').value, byId<HTMLInputElement>('check-winners').value));

function applyHash(): void {
  const linked = decodeCheck(location.hash);
  if (!linked) return;
  setMode('verify');
  linkedPrefix = linked.listPrefix;
  checkSeed.value = linked.seed;
  byId<HTMLInputElement>('check-count').value = String(linked.count);
  byId('check-banner').hidden = false;
  byId('check-banner-text').textContent = `Checking a draw of ${linked.count} winner${linked.count === 1 ? '' : 's'}. Paste the list of entries below, then press Verify the draw.`;
  byId('two').hidden = true;
}
window.addEventListener('hashchange', () => {
  applyHash();
  window.scrollTo(0, 0);
});
void mode;
if (decodeCheck(location.hash)) applyHash();
else {
  try {
    const s = sessionStorage.getItem(STORE);
    if (s && isSeed(s)) lock(s);
  } catch {
    /* none */
  }
}
paintSaved();
readList();
