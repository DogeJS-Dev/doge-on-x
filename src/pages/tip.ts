// /x/tip/ : make a tip link for an X profile. Everything stays in the browser.
import { decodeRecord, encodeRecord, type XRecord } from '../codec.js';
import { handleHint, parseHandle, sameHandle } from '../handle.js';
import { bioLine, pinnedPost, tipLink, PAGES } from '../links.js';
import { checkProof, hasProofBadge } from '../proof.js';
import { addressField, BASE, byId, copyWithFlash, DEMO_ADDRESS, DEMO_HANDLE, HOSTS, setPost, wireDialog, type AddrState } from './common.js';

const handleIn = byId<HTMLInputElement>('handle');
const handleState = byId('handle-state');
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
const demoTag = byId('demo-tag');

let addr: AddrState = { ok: false };
let handle: string | null = null;
let proofRecord: XRecord | null = null;
let current: XRecord | null = null;

function readHandle(): void {
  // the field already shows the @
  if (handleIn.value.startsWith('@')) handleIn.value = handleIn.value.replace(/^@+/, '');
  const v = handleIn.value;
  handle = parseHandle(v);
  handleState.classList.remove('u-ok', 'u-bad');
  if (!v.trim()) handleState.textContent = 'The name after @ on your profile.';
  else if (handle) {
    handleState.textContent = `Looks good: @${handle}`;
    handleState.classList.add('u-ok');
  } else handleState.textContent = handleHint(v);
  sync();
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
  const hash = v.includes('#') ? v.slice(v.indexOf('#')) : v;
  const d = decodeRecord(hash);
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
      readHandle();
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
  if (!result.hidden) render();
}

function render(): void {
  if (!handle || !addr.ok) return;
  const plain: XRecord = { handle, address: addr.address, network: addr.network };
  current = proofRecord && sameHandle(proofRecord.handle, handle) && proofRecord.address === addr.address ? proofRecord : plain;
  // the bio uses the plain, short link; the pinned post and preview use the proven one when there is a proof
  bioOut.value = bioLine(plain, BASE);
  const full = tipLink(current, BASE);
  preview.href = full;
  setPost(post, { text: pinnedPost(), url: full });
  nudge.href = `${PAGES.proof.replace('/x/', '../')}#${encodeRecord(plain)}`;
  const badge = hasProofBadge(current, HOSTS);
  proven.hidden = !badge;
  nudge.closest('p')!.hidden = badge;
  demoTag.hidden = !(addr.address === DEMO_ADDRESS);
}

addr = { ok: false };
addressField(addrIn, byId('addr-state'), (s) => {
  addr = s;
  sync();
}, 'Tips arrive at this address. Starts with D.');
handleIn.addEventListener('input', readHandle);
proofIn.addEventListener('input', readProof);
readHandle();

create.addEventListener('click', () => {
  if (create.disabled) return;
  result.hidden = false;
  render();
  result.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  byId('h-res').focus({ preventScroll: true });
});
byId('demo').addEventListener('click', () => {
  handleIn.value = DEMO_HANDLE;
  addrIn.value = DEMO_ADDRESS;
  readHandle();
  addrIn.dispatchEvent(new Event('input'));
  create.click();
});
byId('copy-bio').addEventListener('click', (e) => void copyWithFlash(e.currentTarget as HTMLElement, bioOut.value));
byId('copy-link').addEventListener('click', (e) => void copyWithFlash(e.currentTarget as HTMLElement, current ? tipLink(current, BASE) : ''));
wireDialog(byId<HTMLDialogElement>('adv-modal'), [byId('adv-open')]);
readProof();

// /x/tip/#<record>: start from a record (the proof page links here with a finished proof)
const start = decodeRecord(location.hash);
if (start.ok) {
  handleIn.value = start.record.handle;
  addrIn.value = start.record.address;
  readHandle();
  addrIn.dispatchEvent(new Event('input'));
  if (start.record.proof) {
    proofIn.value = location.href;
    readProof();
  }
  create.click();
}
