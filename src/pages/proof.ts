// /x/proof/ : make a proof (sign, post, paste the post link) or check one (when the link carries a proof).
import { p2pkhAddress } from '@dogejs/core/address';
import { encodeWif, generatePrivateKey, getPublicKey } from '@dogejs/core/keys';
import { signMessage } from '@dogejs/core/message';
import { getNetwork } from '@dogejs/core/networks';
import type { SignInFields } from '@dogejs/signin/verify';
import { decodeProblem, decodeRecord, encodeRecord, type XRecord } from '../codec.js';
import { handleHint, parseHandle, parsePostUrl, postUrl, profileUrl } from '../handle.js';
import { proofLink, proofPost } from '../links.js';
import { challengeAttrs, checkProof, proofMessage, proofProblem, recordFromSignIn, type ProofCheck } from '../proof.js';
import { addressField, BASE, byId, clear, copyWithFlash, DEMO_HANDLE, el, HOSTS, setPost, shortDate, xMark, type AddrState } from './common.js';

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
  check.hidden = false;
  clear(check);
  const res: ProofCheck = checkProof(r, HOSTS);
  const demo = r.handle === DEMO_HANDLE && r.network === 'testnet';
  const headline = res.ok
    ? el('h1', { class: 'xp-verdict is-ok', id: 'xp-h' }, el('span', { class: 'xp-big', 'aria-hidden': 'true' }), 'Signed by this address')
    : el('h1', { class: 'xp-verdict is-bad', id: 'xp-h' }, el('span', { class: 'xp-big', 'aria-hidden': 'true' }), 'This proof does not check out');
  const claim = el('div', { class: 'xp-claim' },
    el('div', { class: 'xp-row' }, el('span', { class: 'xp-k' }, 'X account'), el('a', { class: 'xp-handle', href: profileUrl(r.handle), target: '_blank', rel: 'noopener noreferrer' }, xMark('xp-x'), '@' + r.handle)),
    el('div', { class: 'xp-row' }, el('span', { class: 'xp-k' }, 'Dogecoin address'), el('code', { class: 'xp-addr' }, r.address)),
    res.ok ? el('div', { class: 'xp-row' }, el('span', { class: 'xp-k' }, 'Signed'), el('span', {}, shortDate(res.signedAt))) : null,
  );
  const body: (Node | null)[] = [];
  if (!res.ok) body.push(el('p', { class: 'u-lead' }, proofProblem(res.reason), ' Do not rely on this link.'));
  else {
    const p = r.proof!;
    if (p.post) {
      body.push(
        el('div', { class: 'xp-post' },
          demo
            ? el('span', { class: 'u-btn xk-post is-off', 'aria-disabled': 'true' }, xMark(), 'Demo: there is no real post')
            : el('a', { class: 'u-btn xk-post', href: postUrl(r.handle, p.post), target: '_blank', rel: 'noopener noreferrer' }, xMark(), 'See the post on X'),
          el('p', { class: 'xp-why' }, `If that post is on @${r.handle}\u2019s own account (check the name above the post), @${r.handle} published this proof, and that is what ties the account to the address.`),
        ),
      );
    } else {
      body.push(el('p', { class: 'xp-why' }, `No post is linked yet. Until @${r.handle} posts this proof on X, it only shows that the address signed the words \u201CI am @${r.handle} on X\u201D.`));
    }
  }
  const text = (() => {
    try {
      return proofMessage(r as XRecord & { proof: NonNullable<XRecord['proof']> });
    } catch {
      return '';
    }
  })();
  const details = text ? el('details', { class: 'ap-where' }, el('summary', {}, 'Show the signed text'), el('pre', { class: 'u-out xp-text' }, text)) : null;
  const trust = el('p', { class: 'xp-trust' },
    'The signature proves that whoever holds this address\u2019s key wrote \u201CI am @' + r.handle + ' on X\u201D. The post on that account proves the account agrees, so tips sent here go to the person behind it.',
  );
  const actions = res.ok && r.proof?.post
    ? el('p', { class: 'u-row xp-pad' }, el('a', { class: 'u-btn alt', href: `../t/#${encodeRecord(r)}` }, `Tip @${r.handle}`), el('a', { class: 'ap-textbtn', href: './' }, 'Make your own proof'))
    : el('p', { class: 'u-row xp-pad' }, el('a', { class: 'ap-textbtn', href: './' }, 'Make your own proof'));
  check.append(
    el('section', { class: 'u-card xp-card', 'aria-labelledby': 'xp-h' },
      demo ? el('div', { class: 'ap-tags' }, el('span', { class: 'ap-demo' }, 'Demo'), el('span', { class: 'u-tag plain' }, 'Test network')) : null,
      headline, claim, ...body, trust, details, actions),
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
const handleState = byId('handle-state');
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
let demoKey: { wif: string; address: string } | null = null;

function readHandle(): void {
  // the field already shows the @
  if (handleIn.value.startsWith('@')) handleIn.value = handleIn.value.replace(/^@+/, '');
  const v = handleIn.value;
  handle = parseHandle(v);
  handleState.classList.remove('u-ok');
  if (!v.trim()) handleState.textContent = 'The X account you want to tie to the address.';
  else if (handle) {
    handleState.textContent = `Looks good: @${handle}`;
    handleState.classList.add('u-ok');
  } else handleState.textContent = handleHint(v);
  syncSigner();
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
}

function reset(): void {
  signed = null;
  finished = null;
  step2.hidden = true;
  step3.hidden = true;
  done.hidden = true;
  signState.textContent = '';
  signState.classList.remove('u-ok', 'u-bad');
}

addressField(addrIn, byId('addr-state'), (s) => {
  addr = s;
  syncSigner();
}, 'A regular address that starts with D. Your wallet signs with it.');
handleIn.addEventListener('input', readHandle);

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
});

function readUrl(): void {
  urlState.classList.remove('u-ok', 'u-bad');
  done.hidden = true;
  finished = null;
  if (!signed) return;
  const v = urlIn.value.trim();
  if (!v) {
    urlState.textContent = 'On X, open your proof post, choose Share, then Copy link.';
    return;
  }
  const p = parsePostUrl(v, signed.handle);
  if (!p.ok) {
    urlState.textContent = p.reason;
    urlState.classList.add('u-bad');
    return;
  }
  finished = { ...signed, proof: { ...signed.proof!, post: p.id } };
  urlState.textContent = 'Got it.';
  urlState.classList.add('u-ok');
  done.hidden = false;
  byId<HTMLInputElement>('proof-out').value = proofLink(finished, BASE);
  byId<HTMLAnchorElement>('to-tip').href = `../tip/#${encodeRecord(finished)}`;
  byId<HTMLAnchorElement>('to-check').href = `#${encodeRecord(finished)}`;
}
urlIn.addEventListener('input', readUrl);
byId('copy-proof').addEventListener('click', (e) => void copyWithFlash(e.currentTarget as HTMLElement, finished ? proofLink(finished, BASE) : ''));

/** Demo: a throwaway test network key made in this page (never shown, sent or stored). */
byId('demo').addEventListener('click', () => {
  if (!demoKey) {
    const net = getNetwork('testnet');
    const k = generatePrivateKey();
    demoKey = { wif: encodeWif(k, { network: net }), address: p2pkhAddress(getPublicKey(k), net) };
    k.fill(0);
  }
  const key = demoKey;
  signer.walletAdapter = {
    name: 'Demo wallet',
    description: 'A test key made in this page',
    async getAddress() {
      await new Promise((r) => setTimeout(r, 400));
      return key.address;
    },
    async signMessage(t: string) {
      await new Promise((r) => setTimeout(r, 300));
      return signMessage(t, key.wif);
    },
  };
  handleIn.value = DEMO_HANDLE;
  addrIn.value = key.address;
  readHandle();
  addrIn.dispatchEvent(new Event('input'));
  byId('demo-note').hidden = false;
  byId('demo-url').hidden = false;
});
byId('demo-url').addEventListener('click', () => {
  urlIn.value = `https://x.com/${DEMO_HANDLE}/status/1866000000000000042`;
  readUrl();
});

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
  readHandle();
  addrIn.dispatchEvent(new Event('input'));
}
readHandle();
route();
window.addEventListener('hashchange', () => {
  route();
  window.scrollTo(0, 0);
});
