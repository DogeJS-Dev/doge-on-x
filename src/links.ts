/** Our own page links and the texts we pre-fill in the X composer. Every text stays well under 280 with its link. */
import { encodeRecord, type XRecord } from './codec.js';
import { fitPost, OUR_LIMIT, xLength } from './intent.js';

export const SITE = 'https://dogejs.com';
export const PAGES = {
  hub: '/x/',
  tip: '/x/tip/',
  tipPage: '/x/t/',
  proof: '/x/proof/',
  price: '/x/price/',
  wow: '/x/wow/',
  profile: '/x/profile/',
  giveaway: '/x/giveaway/',
} as const;

/** `base` is the site origin: https://dogejs.com in production, the page's own origin when testing. */
export const tipLink = (r: XRecord, base = SITE): string => `${base}${PAGES.tipPage}#${encodeRecord(r)}`;
export const proofLink = (r: XRecord, base = SITE): string => `${base}${PAGES.proof}#${encodeRecord(r)}`;

/** The bio line: short, with the plain tip link (no proof inside, so it stays short). */
export function bioLine(r: XRecord, base = SITE): string {
  const { proof: _p, ...plain } = r;
  void _p;
  return `Tips in Dogecoin: ${tipLink(plain, base).replace(/^https:\/\//, '')}`;
}

export function pinnedPost(): string {
  return fitPost('Tip me in Dogecoin \u{1F415} Pick an amount, pay from any Dogecoin wallet. Much thanks. Wow. #Dogecoin', true);
}

export function proofPost(handle: string, address: string): string {
  return fitPost(`Proof: @${handle} owns the Dogecoin address ${address}. Signed with my wallet, check it in your browser:`, true);
}

export function pricePost(headline: string, line: string): string {
  return fitPost(`${headline} ${line} #Dogecoin`, true);
}

export function wowPost(line: string): string {
  return fitPost(line, true);
}

export function profilePost(): string {
  return fitPost('New header, now with Dogecoin. Tips in DOGE welcome. Wow. #Dogecoin', true);
}

export function lockPost(commit: string, entries: number | null): string {
  const who = entries === null ? 'from the replies' : `from ${entries} entries`;
  return fitPost(`Giveaway draw locked \u{1F512} Winners will be drawn ${who} with a fair draw anyone can re-run. Fingerprint: ${commit.slice(0, 16)}`, true);
}

export function winnersPost(winners: readonly string[], commit: string): string {
  const head = 'Giveaway winners \u{1F389} ';
  const tail = ` Seed fingerprint ${commit.slice(0, 16)}. Check the draw:`;
  let shown = winners.slice();
  let text = head + shown.join(' ') + tail;
  while (shown.length > 1 && xLength(text, 1) > OUR_LIMIT) {
    shown = shown.slice(0, -1);
    text = head + shown.join(' ') + ` and ${winners.length - shown.length} more.` + tail;
  }
  return fitPost(text, true);
}

/** "I just tipped @name 25 DOGE" for the thank-you step on the tip page (the amount is optional). */
export function tippedPost(handle: string, doge = ''): string {
  const amt = doge ? `${doge} DOGE ` : '';
  return fitPost(`Just tipped @${handle} ${amt}in Dogecoin \u{1F415} Much thanks for the good posts. Wow. #Dogecoin`, true);
}
