// /x/proof/ : make a proof (sign, post, paste the post link) or check one (when the link carries a proof).
import type { SignInFields } from '@dogejs/signin/verify';
import { decodeProblem, decodeRecord, encodeRecord, type XRecord } from '../codec.js';
import { parsePostUrl, postUrl, profileUrl } from '../handle.js';
import { proofLink, proofPost } from '../links.js';
import { challengeAttrs, checkProof, proofMessage, proofProblem, recordFromSignIn, type ProofCheck } from '../proof.js';
import { addressField, BASE, byId, clear, copyWithFlash, DEMO_HANDLE, el, handleField, HOSTS, ROOT, setPost, setProgress, shortDate, store, xMark, type AddrState } from './common.js';

interface SigninEl extends HTMLElement {
  walletAdapter?: { name: string; description?: string; getAddress(): Promise<string>; signMessage(t: string): Promise<string> };
  close(): void;
  newChallenge(): void;
}

const make = byId('xp-make');
const check = byId('xp-check');

/* ---------------- check a proof ---------------- */
const pageH1 = document.querySelector<HTMLElement>('.xk-head h1');
const pageLead = document.querySelector<HTMLElement>('.xk-head .u-lead');
const how = document.querySelector<HTMLElement>('.xk-how');
const makeTexts = [pageH1?.textContent ?? '', pageLead?.textContent ?? ''];
function checkHead(): void {
  if (pageH1) pageH1.textContent = 'Check a Dogecoin address proof';
  if (pageLead) pageLead.textContent = 'This page checks the signature in your own browser. Nothing is sent anywhere.';
  if (how) how.hidden = true;
}
function makeHead(): void {
  if (pageH1) pageH1.textContent = makeTexts[0] as string;
  if (pageLead) pageLead.textContent = makeTexts[1] as string;
  if (how) how.hidden = false;
}
function showCheck(r: XRecord): void {
  checkHead();
  make.hidden = true;
  byId('restart-box').hidden = true;
  check.hidden = false;
  clear(check);
  const res: ProofCheck = checkProof(r, HOSTS);
  const demo = r.handle === DEMO_HANDLE && r.network === 'testnet';
  const hasPost = !!r.proof?.post;
  const headline = res.ok
    ? el('h1', { class: 'xp-verdict is-ok', id: 'xp-h' }, el('span', { class: 'xp-big', 'aria-hidden': 'true' }), el('span', {}, 'Signed by this address', el('small', {}, hasPost ? 'and posted on the X account' : 'but not posted on X yet')))
    : el('h1', { class: 'xp-verdict is-bad', id: 'xp-h' }, el('span', { class: 'xp-big', 'aria-hidden': 'true' }), el('span', {}, 'This proof does not check out', el('small', {}, 'Do not rely on it')));
  const claim = el('div', { class: 'xp-claim' },
    el('div', { class: 'xp-row' }, el('span', { class: 'xp-k' }, 'X account'), el('a', { class: 'xp-handle', href: profileUrl(r.handle), target: '_blank', rel: 'noopener noreferrer' }, xMark('xp-x'), '@' + r.handle)),
    el('div', { class: 'xp-row' }, el('span', { class: 'xp-k' }, 'Dogecoin address'), el('code', { class: 'xp-addr' }, r.address)),
    res.ok ? el('div', { class: 'xp-row' }, el('span', { class: 'xp-k' }, 'Signed'), el('span', {}, shortDate(res.signedAt))) : null,
  );
  const body: (Node | null)[] = [];
  if (!res.ok) body.push(el('p', { class: 'u-lead' }, proofProblem(res.reason)));
  else {
    const p = r.proof!;
    body.push(
      el('div', { class: 'xp-cols' },
        el('div', { class: 'xp-box' },
          el('h2', { class: 'u-h4' }, 'What this page checked'),
          el('ul', { class: 'xp-list is-ok' },
            el('li', {}, 'The signature matches the address.'),
            el('li', {}, `The signed words say \u201CI am @${r.handle} on X\u201D and name this address.`),
            el('li', {}, `It was made for ${p.host === 'dogejs.com' ? 'dogejs.com' : p.host} on ${shortDate(p.issued)}.`),
            hasPost ? el('li', {}, 'A post on X is linked to it.') : null,
          ),
          el('p', { class: 'xp-fine' }, 'This ran in your browser. Nothing was sent anywhere.'),
        ),
        el('div', { class: 'xp-box is-you' },
          el('h2', { class: 'u-h4' }, 'What you check yourself'),
          hasPost
            ? el('ul', { class: 'xp-list' }, el('li', {}, `Open the post. The name above it must be @${r.handle}, the real account.`), el('li', {}, 'If it is, that account agrees this address is theirs.'))
            : el('ul', { class: 'xp-list' }, el('li', {}, `No post is linked yet. Until @${r.handle} posts this on X, only the address has signed.`)),
        ),
      ),
      hasPost
        ? el('div', { class: 'xp-post' }, demo
            ? el('span', { class: 'u-btn xk-post is-off', 'aria-disabled': 'true' }, xMark(), 'Demo: there is no real post')
            : el('a', { class: 'u-btn xk-post', href: postUrl(r.handle, p.post), target: '_blank', rel: 'noopener noreferrer' }, xMark(), 'See the post on X'))
        : null,
    );
  }
  const text = (() => {
    try {
      return proofMessage(r as XRecord & { proof: NonNullable<XRecord['proof']> });
    } catch {
      return '';
    }
  })();
  const details = text ? el('details', { class: 'ap-where' }, el('summary', {}, 'Show the signed text'), el('pre', { class: 'u-out xp-text' }, text)) : null;
  const linkIn = el('input', { type: 'text', class: 'xk-out', readonly: true, spellcheck: 'false', 'aria-label': 'Link to this proof' });
  linkIn.value = proofLink(r, BASE);
  const copyBtn = el('button', { type: 'button', class: 'u-btn alt sm' }, 'Copy proof link');
  copyBtn.addEventListener('click', () => void copyWithFlash(copyBtn, linkIn.value));
  const share = res.ok ? el('div', { class: 'xp-share' }, el('label', { class: 'xp-k' }, 'Link to this proof'), el('div', { class: 'u-row ap-nowrap' }, linkIn, copyBtn)) : null;
  const actions = res.ok && hasPost
    ? el('p', { class: 'u-row xp-pad' }, el('a', { class: 'u-btn', href: `${ROOT}x/tip/app/#${encodeRecord(r)}` }, 'Add this proof to my tip jar'), el('a', { class: 'u-btn alt', href: `${ROOT}x/t/#${encodeRecord(r)}` }, `Tip @${r.handle}`), el('a', { class: 'ap-textbtn', href: './' }, 'Make your own proof'))
    : el('p', { class: 'u-row xp-pad' }, el('a', { class: 'ap-textbtn', href: './' }, 'Make your own proof'));
  check.append(
    el('section', { class: 'u-card xp-card', 'aria-labelledby': 'xp-h' },
      demo ? el('div', { class: 'ap-tags' }, el('span', { class: 'ap-demo' }, 'Demo'), el('span', { class: 'u-tag plain' }, 'Test network')) : null,
      headline, claim, ...body, share, details, actions),
  );
  document.title = `Proof for @${r.handle} | DogeJS`;
}

function showBroken(why: string): void {
  checkHead();
  make.hidden = true;
  check.hidden = false;
  clear(check);
  check.append(el('section', { class: 'u-card xp-card', role: 'alert' },
    el('h1', { class: 'xp-verdict is-bad' }, el('span', { class: 'xp-big', 'aria-hidden': 'true' }), 'This proof link is not valid'),
    el('p', { class: 'u-lead' }, why, ' Nothing from it was used.'),
    el('p', { class: 'u-row xp-pad' }, el('a', { class: 'u-btn alt', href: './' }, 'Make a proof'))));
}

/* ---------------- make a proof ---------------- */
const handleIn = byId<HTMLInputElement>('handle');
const addrIn = byId<HTMLInputElement>('addr');
const signer = byId<SigninEl>('signer');
const signWait = byId<HTMLButtonElement>('sign-wait');
const signState = byId('sign-state');
const step2 = byId('step2');
const step3 = byId('step3');
const postA = byId<HTMLAnchorElement>('post');
const urlIn = byId<HTMLInputElement>('post-url');
const urlState = byId('post-url-state');
const done = byId('done');
let handle: string | null = null;
let addr: AddrState = { ok: false };
let signed: XRecord | null = null;
let finished: XRecord | null = null;

const SAVED = 'dogejs.x.proof';
const prog = byId('prog');
const now = byId('now');
let posted = false;

function save(): void {
  if (!handle || !addr.ok) return;
  store.set(SAVED, JSON.stringify({ h: handle, a: addr.address, r: signed ? encodeRecord(signed) : '', p: posted, u: urlIn.value.trim() }));
}

/** The one thing to do now, in plain words, and the progress dots. */
function guide(): void {
  let cur = 0;
  let msg = 'Type your X username and your Dogecoin address.';
  if (finished) {
    cur = 3;
    msg = 'Done. Copy your proof link, or add it to your tip jar.';
  } else if (signed && posted) {
    cur = 2;
    msg = 'Posted? On X, tap Share on your post, then Copy link, and paste it in step 3.';
  } else if (signed) {
    cur = 1;
    msg = `Signed. Now post your proof on X from @${signed.handle}, then come back here.`;
  } else if (handle && addr.ok) msg = 'Press Sign with my wallet. It costs nothing and moves no coins.';
  setProgress(prog, Math.min(cur, 2), cur === 3 ? [0, 1, 2] : cur === 2 ? [0, 1] : cur === 1 ? [0] : []);
  now.textContent = msg;
  now.classList.toggle('is-ok', cur === 3);
  byId('restart-box').hidden = !(signed || handle || addr.ok) || !make.isConnected || make.hidden;
}

function syncSigner(): void {
  const ready = !!(handle && addr.ok);
  signer.hidden = !ready;
  signWait.hidden = ready;
  if (ready && handle && addr.ok) {
    const a = challengeAttrs(handle, addr.address, addr.network, location.host);
    for (const [k, v] of Object.entries(a)) if (signer.getAttribute(k) !== v) signer.setAttribute(k, v);
  }
  // a new name or address means a new signature
  if (signed && (!handle || !addr.ok || signed.handle !== handle || signed.address !== addr.address)) reset();
  guide();
  save();
}

function reset(): void {
  signed = null;
  finished = null;
  posted = false;
  step2.hidden = true;
  step3.hidden = true;
  done.hidden = true;
  signState.textContent = '';
  signState.classList.remove('u-ok', 'u-bad');
  urlIn.value = '';
  done.hidden = true;
}

addressField(addrIn, byId('addr-state'), (s) => {
  addr = s;
  syncSigner();
}, 'A regular address that starts with D. Your wallet signs with it.');
handleField(handleIn, byId('handle-state'), (h) => {
  handle = h;
  syncSigner();
}, 'The X account you want to tie to the address.');

signer.addEventListener('doge-signin:verified', (e) => {
  if (!handle || !addr.ok) return;
  const d = (e as CustomEvent<{ address: string; fields: SignInFields; signature: string }>).detail;
  const res = recordFromSignIn(handle, addr.address, d, HOSTS);
  signState.classList.remove('u-ok', 'u-bad');
  clear(signState);
  if (!res.ok) {
    signState.classList.add('u-bad');
    if (res.reason === 'other_address') {
      const use = el('button', { type: 'button', class: 'ap-textbtn' }, 'Use that address');
      use.addEventListener('click', () => {
        addrIn.value = d.address;
        addrIn.dispatchEvent(new Event('input'));
        signer.newChallenge();
        signState.textContent = 'Address changed. Sign again.';
      });
      signState.append(`Your wallet signed with ${d.address}, but the proof is for ${addr.address}. Choose the same address in your wallet. `, use);
    } else signState.textContent = 'That signature is not for this proof. Sign again.';
    return;
  }
  signed = res.record;
  signState.textContent = 'Signed. Your wallet confirmed the address.';
  signState.classList.add('u-ok');
  setTimeout(() => signer.close(), 1200);
  step2.hidden = false;
  setPost(postA, { text: proofPost(handle, addr.address), url: proofLink(signed, BASE) });
  step3.hidden = false;
  readUrl();
  setTimeout(() => byId('h-step2').focus(), 1300);
  guide();
  save();
});

function readUrl(): void {
  urlState.classList.remove('u-ok', 'u-bad');
  done.hidden = true;
  finished = null;
  if (!signed) return;
  const v = urlIn.value.trim();
  if (!v) {
    urlState.textContent = 'On X, open your proof post, choose Share, then Copy link.';
    guide();
    return;
  }
  const p = parsePostUrl(v, signed.handle);
  if (!p.ok) {
    urlState.textContent = p.reason;
    urlState.classList.add('u-bad');
    guide();
    return;
  }
  finished = { ...signed, proof: { ...signed.proof!, post: p.id } };
  urlState.textContent = 'Got it.';
  urlState.classList.add('u-ok');
  done.hidden = false;
  byId<HTMLInputElement>('proof-out').value = proofLink(finished, BASE);
  byId<HTMLAnchorElement>('to-tip').href = `${ROOT}x/tip/app/#${encodeRecord(finished)}`;
  byId<HTMLAnchorElement>('to-check').href = `#${encodeRecord(finished)}`;
  guide();
  save();
}
urlIn.addEventListener('input', readUrl);
byId('posted').addEventListener('click', () => {
  posted = true;
  guide();
  save();
  urlIn.focus();
});
byId('post').addEventListener('click', () => {
  if (byId('post').getAttribute('aria-disabled') === 'true') return;
  posted = true;
  guide();
  save();
});
byId('restart').addEventListener('click', () => {
  store.del(SAVED);
  handleIn.value = '';
  addrIn.value = '';
  handleIn.dispatchEvent(new Event('input'));
  addrIn.dispatchEvent(new Event('input'));
  reset();
  guide();
  handleIn.focus();
});
byId('copy-proof').addEventListener('click', (e) => void copyWithFlash(e.currentTarget as HTMLElement, finished ? proofLink(finished, BASE) : ''));


/* ---------------- route ---------------- */
function route(): void {
  const h = location.hash;
  if (!h || h === '#') {
    makeHead();
    make.hidden = false;
    check.hidden = true;
    return;
  }
  const d = decodeRecord(h);
  if (!d.ok) return showBroken(decodeProblem(d.reason));
  if (d.record.proof) return showCheck(d.record);
  // a plain record: start a proof for it
  makeHead();
  make.hidden = false;
  check.hidden = true;
  handleIn.value = d.record.handle;
  addrIn.value = d.record.address;
  handleIn.dispatchEvent(new Event('input'));
  addrIn.dispatchEvent(new Event('input'));
}

/** Coming back (a refresh, or after posting on X): the details and the signature are kept on this device. */
function resume(): void {
  const s = (() => {
    try {
      return JSON.parse(store.get(SAVED) ?? 'null') as { h?: string; a?: string; r?: string; p?: boolean; u?: string } | null;
    } catch {
      return null;
    }
  })();
  if (!s || typeof s.h !== 'string' || typeof s.a !== 'string') return;
  handleIn.value = s.h;
  addrIn.value = s.a;
  handleIn.dispatchEvent(new Event('input'));
  addrIn.dispatchEvent(new Event('input'));
  if (!handle || !addr.ok || !s.r) return;
  const d = decodeRecord(s.r);
  // only a signature that still checks out, for this very name and address, is taken back
  if (!d.ok || !d.record.proof || d.record.handle !== handle || d.record.address !== addr.address || !checkProof(d.record, HOSTS).ok) return;
  signed = d.record;
  posted = !!s.p;
  signState.textContent = 'Signed earlier. Your wallet confirmed the address.';
  signState.classList.add('u-ok');
  step2.hidden = false;
  step3.hidden = false;
  setPost(postA, { text: proofPost(handle, addr.address), url: proofLink(signed, BASE) });
  if (typeof s.u === 'string' && s.u) urlIn.value = s.u;
  readUrl();
  guide();
}
const hasHash = !!location.hash && location.hash !== '#';
route();
if (!hasHash) resume();
window.addEventListener('hashchange', () => {
  route();
  window.scrollTo(0, 0);
});
