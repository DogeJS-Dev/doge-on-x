// /x/tip/ : make a tip link for an X profile. Everything stays in the browser.
import { decodeLink, decodeRecord, encodeRecord, type XRecord } from '../codec.js';
import { sameHandle } from '../handle.js';
import { drawQr, fontsReady, makeCanvas, BODY, DISPLAY, INK, GOLD, roundRect } from '../canvas.js';
import { postMeter } from '../intent.js';
import { bioLine, pinnedPost, tipLink } from '../links.js';
import { checkProof, hasProofBadge } from '../proof.js';
import { addressField, BASE, byId, copyWithFlash, downloadCanvas, flashButton, handleField, HOSTS, ROOT, setPost, setProgress, store, wireDialog, type AddrState } from './common.js';

const handleIn = byId<HTMLInputElement>('handle');
const addrIn = byId<HTMLInputElement>('addr');
const create = byId<HTMLButtonElement>('create');
const result = byId('result');
const bioOut = byId<HTMLInputElement>('bio-out');
const proofIn = byId<HTMLInputElement>('proof-in');
const proofState = byId('proof-state');
const post = byId<HTMLAnchorElement>('post');
const preview = byId<HTMLAnchorElement>('preview');
const nudge = byId<HTMLAnchorElement>('nudge');
const proven = byId('proven');
const qr = byId<HTMLCanvasElement>('qr');

let addr: AddrState = { ok: false };
let handle: string | null = null;
let proofRecord: XRecord | null = null;
let current: XRecord | null = null;

const SAVED = 'dogejs.x.tip';
const prog = byId('prog');
const formCard = byId('form-card');
const summary = byId('summary');
let made = false;
let bioCopied = false;
let posted = false;

function stage(): void {
  if (!made) setProgress(prog, 0);
  else setProgress(prog, posted ? 3 : bioCopied ? 2 : 1, [0, ...(bioCopied ? [1] : []), ...(posted ? [2] : [])]);
}

function readProof(): void {
  const v = proofIn.value.trim();
  proofRecord = null;
  proofState.classList.remove('u-ok', 'u-bad');
  if (!v) {
    proofState.textContent = 'Optional. Paste the link from the proof page to show a green Proof badge.';
    sync();
    return;
  }
  const d = decodeLink(v);
  if (!d.ok || !d.record.proof) {
    proofState.textContent = 'That is not a proof link. Make one on the proof page.';
    proofState.classList.add('u-bad');
  } else if (!checkProof(d.record, HOSTS).ok) {
    proofState.textContent = 'The signature in that link does not check out.';
    proofState.classList.add('u-bad');
  } else if ((handle && !sameHandle(handle, d.record.handle)) || (addr.ok && addr.address !== d.record.address)) {
    proofState.textContent = `That proof is for @${d.record.handle} and ${d.record.address.slice(0, 8)}..., not for the name and address above.`;
    proofState.classList.add('u-bad');
  } else if (!d.record.proof.post) {
    proofState.textContent = 'Signed, but the link of your post is missing. Finish step 3 on the proof page.';
    proofState.classList.add('u-bad');
  } else {
    proofRecord = d.record;
    proofState.textContent = 'Proof checked. Your tip page will show the green badge.';
    proofState.classList.add('u-ok');
    if (!handleIn.value.trim()) {
      handleIn.value = d.record.handle;
      handleIn.dispatchEvent(new Event('input'));
    }
    if (!addrIn.value.trim()) {
      addrIn.value = d.record.address;
      addrIn.dispatchEvent(new Event('input'));
    }
  }
  sync();
}

function sync(): void {
  create.disabled = !(handle && addr.ok);
  create.textContent = made ? 'Update my tip link' : 'Make my tip link';
  if (!result.hidden) render();
}

async function drawQrCard(link: string, h: string): Promise<HTMLCanvasElement> {
  await fontsReady();
  const W = 1000;
  const { canvas, ctx } = makeCanvas(W, 1240);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 0, W, 1240);
  ctx.fillStyle = INK;
  roundRect(ctx, 76, 96, 856, 1000, 48);
  ctx.fill();
  ctx.fillStyle = '#fff';
  roundRect(ctx, 64, 84, 856, 1000, 48);
  ctx.fill();
  drawQr(ctx, link, 132, 152, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  let size = 64;
  ctx.font = `900 ${size}px ${DISPLAY}`;
  while (size > 30 && ctx.measureText('@' + h).width > 780) {
    size -= 2;
    ctx.font = `900 ${size}px ${DISPLAY}`;
  }
  ctx.fillText('@' + h, W / 2, 960);
  ctx.font = `700 38px ${BODY}`;
  ctx.fillStyle = '#6B5C3E';
  ctx.fillText('Scan to tip in Dogecoin', W / 2, 1030);
  ctx.font = `700 34px ${BODY}`;
  ctx.fillStyle = INK;
  ctx.fillText('dogejs.com/x/t', W / 2, 1176);
  return canvas;
}
async function paintQr(link: string, h: string): Promise<void> {
  const c = qr.getContext('2d') as CanvasRenderingContext2D;
  c.clearRect(0, 0, 200, 200);
  drawQr(c, link, 0, 0, 200);
  qrCardLink = link;
  qrCardHandle = h;
}
let qrCardLink = '';
let qrCardHandle = '';

function render(): void {
  if (!handle || !addr.ok) return;
  const plain: XRecord = { handle, address: addr.address, network: addr.network };
  current = proofRecord && sameHandle(proofRecord.handle, handle) && proofRecord.address === addr.address ? proofRecord : plain;
  // the bio uses the plain, short link; the pinned post and preview use the proven one when there is a proof
  bioOut.value = bioLine(plain, BASE);
  const full = tipLink(current, BASE);
  preview.href = full;
  setPost(post, { text: pinnedPost(), url: full });
  nudge.href = `${ROOT}x/proof/app/#${encodeRecord(plain)}`;
  const badge = hasProofBadge(current, HOSTS);
  proven.hidden = !badge;
  nudge.closest('p')!.hidden = badge;
  byId('mini-n').textContent = '@' + handle;
  const mb = byId('bio-count');
  const bm = postMeter(bioOut.value, 0);
  mb.textContent = `${bm.used} characters. X allows 160 in a bio, so keep the rest short.`;
  mb.classList.toggle('u-bad', bm.used > 160);
  const miniB = document.querySelector('.xk-mini-b');
  if (miniB) {
    miniB.textContent = badge ? 'Proof' : 'Claimed';
    miniB.classList.toggle('is-proof', badge);
  }
  void paintQr(bioLineLink(plain), handle);
  store.set(SAVED, JSON.stringify({ h: handle, a: addr.address }));
  stage();
}
const bioLineLink = (r: XRecord): string => tipLink(r, BASE);

addr = { ok: false };
addressField(addrIn, byId('addr-state'), (s) => {
  addr = s;
  sync();
}, 'Tips arrive at this address. Starts with D.');
handleField(handleIn, byId('handle-state'), (h) => {
  handle = h;
  if (proofIn.value.trim()) readProof();
  else sync();
}, 'The name after @ on your profile. Pasting a profile link works too.');
proofIn.addEventListener('input', readProof);

create.addEventListener('click', () => {
  if (create.disabled) return;
  made = true;
  result.hidden = false;
  showSummary(true);
  render();
  result.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  byId('h-res').focus({ preventScroll: true });
});
byId('copy-bio').addEventListener('click', async (e) => {
  const ok = await copyWithFlash(e.currentTarget as HTMLElement, bioOut.value);
  if (ok) {
    bioCopied = true;
    stage();
  }
});
post.addEventListener('click', () => {
  if (post.getAttribute('aria-disabled') === 'true') return;
  posted = true;
  stage();
});
function showSummary(on: boolean): void {
  formCard.hidden = on;
  summary.hidden = !on;
  if (on && handle && addr.ok) {
    byId('sum-h').textContent = '@' + handle;
    byId('sum-a').textContent = addr.address;
  }
}
byId('edit').addEventListener('click', () => {
  showSummary(false);
  handleIn.focus();
});
byId('dl-qr').addEventListener('click', async (e) => {
  const b = e.currentTarget as HTMLButtonElement;
  try {
    await downloadCanvas(await drawQrCard(qrCardLink, qrCardHandle), `tip-${qrCardHandle}-qr.png`);
    flashButton(b, 'Saved', true);
  } catch {
    flashButton(b, 'Could not save', false);
  }
});
byId('copy-link').addEventListener('click', (e) => void copyWithFlash(e.currentTarget as HTMLElement, current ? tipLink(current, BASE) : ''));
wireDialog(byId<HTMLDialogElement>('adv-modal'), [byId('adv-open')]);
readProof();

// saved details from last time
if (!location.hash) {
  try {
    const s = JSON.parse(store.get(SAVED) ?? 'null') as { h?: string; a?: string } | null;
    if (s && typeof s.h === 'string' && typeof s.a === 'string') {
      handleIn.value = s.h;
      addrIn.value = s.a;
      handleIn.dispatchEvent(new Event('input'));
      addrIn.dispatchEvent(new Event('input'));
    }
  } catch {
    /* none */
  }
}

// /x/tip/#<record>: start from a record (the proof page links here with a finished proof)
const start = decodeRecord(location.hash);
if (start.ok) {
  handleIn.value = start.record.handle;
  addrIn.value = start.record.address;
  handleIn.dispatchEvent(new Event('input'));
  addrIn.dispatchEvent(new Event('input'));
  if (start.record.proof) {
    proofIn.value = location.href;
    readProof();
  }
  create.click();
}

stage();
