// /x/t/ : a tip page for an X profile. Everything from the link is shown as text, never as markup.
import { decodeProblem, decodeRecord, encodeRecord, type XRecord } from '../codec.js';
import { postUrl, profileUrl } from '../handle.js';
import { hasProofBadge } from '../proof.js';
import { byId, clear, el, DEMO_ADDRESS, HOSTS, ROOT, xMark } from './common.js';

const CHIPS = [10n, 25n, 50n, 100n].map((d) => d * 100_000_000n);
const root = byId('xt-view');

const dogeText = (k: bigint): string => {
  const w = k / 100_000_000n;
  const f = (k % 100_000_000n).toString().padStart(8, '0').replace(/0+$/, '');
  return f ? `${w}.${f}` : `${w}`;
};
const group = (s: string): string => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const fmt = (k: bigint): string => {
  const [w, f] = dogeText(k).split('.') as [string, string?];
  return group(w) + (f ? '.' + f : '');
};

/** "12.5" -> koinu, or null. At least 1 DOGE (wallets refuse dust), at most 10 million. */
function parseAmount(t: string): bigint | null {
  const m = /^(\d{1,8})(?:[.,](\d{1,8}))?$/.exec(t.trim());
  if (!m) return null;
  const k = BigInt(m[1] as string) * 100_000_000n + BigInt(((m[2] ?? '') + '00000000').slice(0, 8));
  return k >= 100_000_000n && k <= 1_000_000_000_000_000n ? k : null;
}

function invalid(why: string, empty: boolean): void {
  clear(root);
  root.append(
    el('div', { class: 'u-card xt-card xt-invalid', role: 'alert' },
      el('h1', {}, empty ? 'Open a tip link' : 'This tip link is not valid'),
      el('p', { class: 'u-lead' }, empty ? 'This page shows a tip jar for an X profile. Open it from the link in someone\u2019s profile.' : why + ' Nothing from it was used.'),
      el('p', { class: 'u-row xt-pad' }, el('a', { class: 'u-btn', href: '../tip/' }, 'Make your own tip link')),
    ),
  );
}

function render(r: XRecord): void {
  clear(root);
  const demo = r.address === DEMO_ADDRESS;
  const proven = hasProofBadge(r, HOSTS);
  let koinu: bigint | null = CHIPS[1] as bigint;
  let custom = false;

  const tags = el('div', { class: 'ap-tags' },
    demo ? el('span', { class: 'ap-demo' }, 'Demo') : null,
    r.network === 'testnet' ? el('span', { class: 'u-tag plain' }, 'Test network') : null,
  );
  const handleLink = el('a', { class: 'xt-handle', href: profileUrl(r.handle), target: '_blank', rel: 'noopener noreferrer' }, '@' + r.handle);
  const badge = proven
    ? el('a', { class: 'xt-badge is-proof', href: `../proof/#${encodeRecord(r)}`, title: 'See the proof' }, 'Proof')
    : el('span', { class: 'xt-badge is-claimed' }, 'Claimed');
  const who = el('div', { class: 'xt-who' },
    el('span', { class: 'xt-avatar', 'aria-hidden': 'true' }, xMark('xt-x')),
    el('div', { class: 'xt-who-t' }, el('p', { class: 'xt-on' }, 'On X'), el('p', { class: 'xt-name' }, handleLink, badge)),
  );
  const h1 = el('h1', {}, 'Tip ', el('span', { class: 'xt-at' }, '@' + r.handle), ' in Dogecoin');

  const chipRow = el('div', { class: 'xt-chips', role: 'radiogroup', 'aria-label': 'Amount' });
  const chipBtns = CHIPS.map((c, i) => {
    const b = el('button', { type: 'button', role: 'radio', class: 'xt-chip', 'aria-checked': String(i === 1), tabindex: i === 1 ? '0' : '-1' }, `${fmt(c)} DOGE`);
    b.addEventListener('click', () => {
      custom = false;
      other.value = '';
      otherState.textContent = '';
      koinu = c;
      sync();
    });
    return b;
  });
  chipRow.append(...chipBtns);
  chipRow.addEventListener('keydown', (e) => {
    const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    const cur = Math.max(0, chipBtns.findIndex((b) => b.getAttribute('aria-checked') === 'true'));
    const next = chipBtns[(cur + d + chipBtns.length) % chipBtns.length] as HTMLButtonElement;
    next.focus();
    next.click();
  });
  const other = el('input', { type: 'text', id: 'xt-other', inputmode: 'decimal', autocomplete: 'off', placeholder: 'Other amount', 'aria-describedby': 'xt-other-state' });
  const otherState = el('p', { class: 'u-help', id: 'xt-other-state', 'aria-live': 'polite' });
  other.addEventListener('input', () => {
    const t = other.value.trim();
    custom = t !== '';
    koinu = custom ? parseAmount(t) : null;
    otherState.textContent = custom && koinu === null ? 'Type a number of DOGE, at least 1.' : '';
    if (!custom) koinu = null;
    sync();
  });
  const payHost = el('div', { class: 'xt-pay' });
  const thanks = el('p', { class: 'u-ok xt-thanks', role: 'status', 'aria-live': 'polite', hidden: true }, 'Sent. Much thanks. Wow.');

  const explain = proven
    ? el('p', { class: 'xt-explain' }, el('strong', {}, 'Proof: '), `this address signed \u201CI am @${r.handle} on X\u201D, and @${r.handle} posted that proof on X. `,
        el('a', { href: postUrl(r.handle, r.proof!.post), target: '_blank', rel: 'noopener noreferrer' }, 'See the post'), ' and check it is on @' + r.handle + '\u2019s account.')
    : el('p', { class: 'xt-explain' }, el('strong', {}, 'Claimed: '), `anyone can make a link with any name, so this is not proven to be @${r.handle}\u2019s address. If you are not sure, ask them on X.`);

  const card = el('section', { class: 'u-card xt-card', 'aria-labelledby': 'xt-h1' },
    tags, who, h1,
    chipRow,
    el('div', { class: 'xt-other' }, el('label', { for: 'xt-other', class: 'ap-sr' }, 'Other amount in DOGE'), other, otherState),
    payHost, thanks,
    el('div', { class: 'xt-to' }, el('span', {}, 'Goes to this Dogecoin address'), el('code', { class: 'xt-addr' }, r.address)),
    explain,
  );
  h1.id = 'xt-h1';
  root.append(card);
  document.title = `Tip @${r.handle} in Dogecoin | DogeJS`;

  function sync(): void {
    chipBtns.forEach((b, i) => {
      const on = !custom && koinu === CHIPS[i];
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on || (custom && i === 1) ? 0 : -1;
    });
    clear(payHost);
    if (koinu === null) {
      payHost.append(el('p', { class: 'u-help xt-choose' }, 'Choose or type an amount.'));
      return;
    }
    const w = document.createElement('doge-pay');
    w.setAttribute('mode', 'button');
    w.setAttribute('button-block', '');
    w.setAttribute('button-size', 'lg');
    w.setAttribute('button-label', `Tip ${fmt(koinu)} DOGE`);
    w.setAttribute('address', r.address);
    w.setAttribute('network', r.network);
    w.setAttribute('amount', dogeText(koinu));
    w.setAttribute('label', `Tip for @${r.handle}`);
    w.setAttribute('wallet-url', `${ROOT}wallet/app/`);
    const done = (): void => {
      thanks.hidden = false;
    };
    w.addEventListener('doge-pay:sent', done);
    w.addEventListener('doge-pay:confirmed', done);
    payHost.append(w);
  }
  sync();
}

function start(): void {
  const d = decodeRecord(location.hash);
  if (!d.ok) {
    invalid(decodeProblem(d.reason), d.reason === 'empty');
    return;
  }
  render(d.record);
}
start();
window.addEventListener('hashchange', start);
