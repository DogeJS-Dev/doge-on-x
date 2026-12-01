import { describe, expect, it } from 'vitest';
import { encodeWif, generatePrivateKey, getNetwork, getPublicKey, p2pkhAddress, signMessage } from '@dogejs/core';
import { createSignInMessage, parseSignInMessage } from '@dogejs/signin/verify';
import {
  bioLine, checkProof, commitment, crcHex, csvEscape, decodeCheck, decodeRecord, dogeDecimal, dogeSpeak, draw, encodeCheck, encodeRecord,
  fitPost, followIntentUrl, formatFiat, formatRate, friendlyDoge, hasProofBadge, headline, isBlockedText, isBlockedWord, listFingerprint,
  lockPost, minorToKoinu, newSeed, parseAmount, parseDoge, parseEntries, parseHandle, parsePostUrl, parsePriceText, payoutCsv,
  pinnedPost, postIntentUrl, decodeLink, verifyDraw, pricePost, proofLink, proofMessage, proofPost, proofStatement, recordFromSignIn, revealMatches, sigFromUrl,
  sigToUrl, tagline, tipLink, winnersPost, wowPost, xLength, HashStream, contentWords, kindOf, cleanText, clipText, PRESETS,
  type XRecord,
} from '../src/index.js';
import { parsePayoutCsv } from './vendor/cli-csv.js';

const MAIN = 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L';
const TEST = 'nUCAGGgZEPN1QyknmQe1oAku817bQAFKFt';
const HOSTS = ['dogejs.com', '127.0.0.1:9041'];

function key(net: 'mainnet' | 'testnet' = 'mainnet') {
  const n = getNetwork(net);
  const k = generatePrivateKey();
  return { wif: encodeWif(k, { network: n }), address: p2pkhAddress(getPublicKey(k), n) };
}

/** Signs a proof exactly like the wallet would (the page builds the same text). */
function signed(handle: string, k: { wif: string; address: string }, o: { host?: string; issued?: number; expires?: number; post?: string; network?: 'mainnet' | 'testnet' } = {}): XRecord {
  const network = o.network ?? 'mainnet';
  const proof = { host: o.host ?? 'dogejs.com', nonce: 'a1b2c3d4e5f60718293a4b5c6d7e8f90', issued: o.issued ?? Date.UTC(2026, 10, 28, 16, 0, 0, 123), expires: o.expires ?? 600, signature: '', post: o.post ?? '' };
  const r: XRecord = { handle, address: k.address, network, proof };
  proof.signature = signMessage(proofMessage(r as XRecord & { proof: typeof proof }), k.wif);
  return r;
}

describe('handles and post links', () => {
  it('reads handles typed in many ways', () => {
    expect(parseHandle('@your_handle_goes_here')).toBe('your_handle_goes_here');
    expect(parseHandle(' your_handle_goes_here ')).toBe('your_handle_goes_here');
    expect(parseHandle('https://x.com/Doge_Fan')).toBe('Doge_Fan');
    expect(parseHandle('twitter.com/abc/')).toBe('abc');
    expect(parseHandle('@')).toBeNull();
    expect(parseHandle('has space')).toBeNull();
    expect(parseHandle('a'.repeat(16))).toBeNull();
    expect(parseHandle('na\u200Bme')).toBeNull();
    expect(parseHandle('n\u00E4me')).toBeNull();
  });
  it('accepts only status links of the same handle', () => {
    expect(parsePostUrl('https://x.com/your_handle_goes_here/status/1234567890123456789', 'Your_Handle_Goes_Here')).toEqual({ ok: true, id: '1234567890123456789' });
    expect(parsePostUrl('twitter.com/your_handle_goes_here/status/42?s=20', 'your_handle_goes_here')).toEqual({ ok: true, id: '42' });
    expect(parsePostUrl('https://mobile.twitter.com/your_handle_goes_here/status/42/photo/1', 'your_handle_goes_here')).toEqual({ ok: true, id: '42' });
    const bad = [
      'https://x.com/example_other_account/status/42',
      'https://x.com.evil.example/your_handle_goes_here/status/42',
      'https://evil.example/x.com/your_handle_goes_here/status/42',
      'https://x.com/your_handle_goes_here',
      'https://x.com/your_handle_goes_here/status/abc',
      'https://x.com/i/web/status/42',
      'javascript:alert(1)',
      'https://user:pw@x.com/your_handle_goes_here/status/42',
      'https://x.com:8443/your_handle_goes_here/status/42',
      'https://x.com/your_handle_goes_here/status/' + '9'.repeat(21),
      'ftp://x.com/your_handle_goes_here/status/42',
      '',
    ];
    for (const b of bad) expect(parsePostUrl(b, 'your_handle_goes_here').ok, b).toBe(false);
  });
});

describe('link codec', () => {
  const plain: XRecord = { handle: 'your_handle_goes_here', address: MAIN, network: 'mainnet' };
  it('round trips a tip link and stays short enough for a profile', () => {
    const f = encodeRecord(plain);
    expect(f).toBe(`1~your_handle_goes_here~${MAIN}~${crcHex(`1~your_handle_goes_here~${MAIN}`)}`);
    expect(decodeRecord('#' + f)).toEqual({ ok: true, record: plain });
    const long = { ...plain, handle: 'a'.repeat(15) };
    expect(tipLink(long).length).toBeLessThanOrEqual(90);
    expect(bioLine(long).length).toBeLessThanOrEqual(100);
  });
  it('round trips a proof, and undoes %7E only', () => {
    const r = signed('your_handle_goes_here', key(), { post: '1234567890123456789' });
    const f = encodeRecord(r);
    expect(decodeRecord(f)).toEqual({ ok: true, record: r });
    expect(decodeRecord(f.replace(/~/g, '%7E'))).toEqual({ ok: true, record: r });
    expect(decodeRecord(f.replace(/~/g, '%7e'))).toEqual({ ok: true, record: r });
    expect(f.length).toBeLessThan(260);
  });
  it('decodeLink reads a whole link or just the fragment', () => {
    const f = encodeRecord(plain);
    for (const t of [tipLink(plain), ' ' + tipLink(plain, 'http://127.0.0.1:9061') + ' ', '#' + f, f, 'https://example.org/any/path/#' + f.replace(/~/g, '%7E')]) expect(decodeLink(t)).toEqual({ ok: true, record: plain });
    expect(decodeLink('https://dogejs.com/x/t/')).toEqual({ ok: false, reason: 'malformed' });
    expect(decodeLink('https://dogejs.com/x/t/#')).toEqual({ ok: false, reason: 'empty' });
    expect(decodeLink(tipLink(plain).slice(0, -1))).toEqual({ ok: false, reason: 'malformed' });
    expect(decodeLink(tipLink(plain).replace('your_handle_goes_here', 'dogejs_dem0'))).toEqual({ ok: false, reason: 'damaged' });
    expect(decodeLink(undefined as unknown as string)).toEqual({ ok: false, reason: 'empty' });
  });
  it('signatures convert between base64 and base64url canonically', () => {
    const sig = signMessage('hello', key().wif);
    const u = sigToUrl(sig) as string;
    expect(u).toHaveLength(87);
    expect(sigFromUrl(u)).toBe(sig);
    expect(sigFromUrl(u.slice(0, 86) + 'B')).toBeNull(); // spare bits not zero
    expect(sigToUrl(sig.slice(0, 87))).toBeNull();
  });
  it('refuses malformed, damaged and non-canonical links', () => {
    const good = encodeRecord(plain);
    const resign = (body: string) => `${body}~${crcHex(body)}`;
    const cases: [string, string][] = [
      ['', 'empty'],
      ['#', 'empty'],
      [good.slice(0, -1), 'malformed'],
      [good.replace('your_handle_goes_here', 'dogejs_demO'), 'damaged'],
      [good.replace(/^1/, '2'), 'unknown version'],
      ['x' + good, 'malformed'],
      [good + '~', 'malformed'],
      [good + '&utm=1', 'malformed'],
      [good.replace(/~/, '~~'), 'malformed'],
      [resign(`1~dogejs demo~${MAIN}`), 'malformed'],
      [resign(`1~your_handle_goes_here~${MAIN.slice(0, -1)}X`), 'bad field'],
      [resign(`1~your_handle_goes_here_much_too_long~${MAIN}`), 'bad field'],
      [resign(`1~~${MAIN}`), 'bad field'],
      [good.toUpperCase(), 'malformed'],
      ['1~' + 'a'.repeat(700), 'too long'],
    ];
    for (const [f, why] of cases) {
      const d = decodeRecord(f);
      expect(d.ok, f).toBe(false);
      if (!d.ok) expect(d.reason, f).toBe(why);
    }
  });
  it('refuses non-canonical proof fields', () => {
    const r = signed('your_handle_goes_here', key(), { post: '77' });
    const parts = encodeRecord(r).split('~').slice(0, -1);
    const variant = (i: number, v: string) => {
      const p = parts.slice();
      p[i] = v;
      const body = p.join('~');
      return decodeRecord(`${body}~${crcHex(body)}`);
    };
    expect(variant(3, 'dogejs.com').ok).toBe(false); // must be written as ""
    expect(variant(3, 'Evil.Example').ok).toBe(false);
    expect(variant(4, 'short').ok).toBe(false);
    expect(variant(5, '0' + parts[5]).ok).toBe(false);
    expect(variant(5, '99').ok).toBe(false);
    expect(variant(6, '0600').ok).toBe(false);
    expect(variant(6, '86401').ok).toBe(false);
    expect(variant(7, (parts[7] as string).slice(1)).ok).toBe(false);
    expect(variant(8, '077').ok).toBe(false);
    expect(variant(8, '77').ok).toBe(true);
  });
});

describe('proofs (adversarial)', () => {
  const k = key();
  const good = signed('your_handle_goes_here', k, { post: '42' });
  it('accepts a real signature and shows the badge only with a post', () => {
    expect(checkProof(good, HOSTS)).toEqual({ ok: true, signedAt: good.proof?.issued, host: 'dogejs.com' });
    expect(hasProofBadge(good, HOSTS)).toBe(true);
    expect(hasProofBadge({ ...good, proof: { ...good.proof!, post: '' } }, HOSTS)).toBe(false);
    expect(hasProofBadge({ handle: good.handle, address: good.address, network: 'mainnet' }, HOSTS)).toBe(false);
  });
  it('the signed text is the sign-in format with our statement', () => {
    const msg = proofMessage(good as XRecord & { proof: NonNullable<XRecord['proof']> });
    const f = parseSignInMessage(msg);
    expect(f.statement).toBe(`I am @your_handle_goes_here on X. My Dogecoin address is ${k.address}.`);
    expect(f.domain).toBe('dogejs.com');
    expect(f.uri).toBe('https://dogejs.com/x/proof/');
    expect(proofStatement('A', 'B')).toBe('I am @A on X. My Dogecoin address is B.');
  });
  it('survives encoding and decoding', () => {
    const d = decodeRecord(encodeRecord(good));
    expect(d.ok && checkProof(d.record, HOSTS).ok).toBe(true);
  });
  it('wrong address: a signature by another key', () => {
    const other = key();
    expect(checkProof({ ...good, address: other.address }, HOSTS)).toEqual({ ok: false, reason: 'bad_signature' });
  });
  it('altered handle (even only its case)', () => {
    expect(checkProof({ ...good, handle: 'dogejs_dem0' }, HOSTS).ok).toBe(false);
    expect(checkProof({ ...good, handle: 'DogeJS_Demo' }, HOSTS).ok).toBe(false);
  });
  it('replayed signature for another handle', () => {
    const forAlice = signed('alice_doge', k);
    const replay: XRecord = { ...forAlice, handle: 'bob_doge' };
    expect(checkProof(forAlice, HOSTS).ok).toBe(true);
    expect(checkProof(replay, HOSTS).ok).toBe(false);
  });
  it('altered time, nonce, expiry or host', () => {
    const p = good.proof!;
    expect(checkProof({ ...good, proof: { ...p, issued: p.issued + 1 } }, HOSTS).ok).toBe(false);
    expect(checkProof({ ...good, proof: { ...p, nonce: p.nonce.replace('a', 'b') } }, HOSTS).ok).toBe(false);
    expect(checkProof({ ...good, proof: { ...p, expires: 601 } }, HOSTS).ok).toBe(false);
    expect(checkProof({ ...good, proof: { ...p, host: '127.0.0.1:9041' } }, HOSTS).ok).toBe(false);
  });
  it('a proof signed on another site is refused, even if valid there', () => {
    const elsewhere = signed('your_handle_goes_here', k, { host: 'evil.example' });
    expect(checkProof(elsewhere, ['evil.example']).ok).toBe(true);
    expect(checkProof(elsewhere, HOSTS)).toEqual({ ok: false, reason: 'other_site' });
  });
  it('a mangled signature is refused, never throws', () => {
    const p = good.proof!;
    const flipped = p.signature.slice(0, 10) + (p.signature[10] === 'A' ? 'B' : 'A') + p.signature.slice(11);
    expect(checkProof({ ...good, proof: { ...p, signature: flipped } }, HOSTS).ok).toBe(false);
    expect(checkProof({ ...good, proof: { ...p, signature: 'not base64' } }, HOSTS).ok).toBe(false);
    expect(checkProof({ ...good, proof: { ...p, signature: 'A'.repeat(87) + '=' } }, HOSTS).ok).toBe(false);
  });
  it('the post id is not signed: changing it keeps the signature but the page checks the account', () => {
    expect(checkProof({ ...good, proof: { ...good.proof!, post: '43' } }, HOSTS).ok).toBe(true);
  });
  it('test network proofs work and are not confused with main network', () => {
    const t = key('testnet');
    const r = signed('your_handle_goes_here', t, { network: 'testnet' });
    expect(checkProof(r, HOSTS).ok).toBe(true);
    expect(checkProof({ ...r, network: 'mainnet' }, HOSTS).ok).toBe(false);
  });
  it('local testing host uses http', () => {
    const r = signed('your_handle_goes_here', k, { host: '127.0.0.1:9041' });
    expect(parseSignInMessage(proofMessage(r as XRecord & { proof: NonNullable<XRecord['proof']> })).uri).toBe('http://127.0.0.1:9041/x/proof/');
    expect(checkProof(r, HOSTS).ok).toBe(true);
  });
});

describe('recordFromSignIn (what the sign-in element reports)', () => {
  const k = key();
  const issued = new Date(Date.UTC(2026, 10, 28, 12, 0, 0, 5));
  const fieldsFor = (over: Record<string, unknown> = {}) => {
    const msg = createSignInMessage({
      domain: 'dogejs.com', address: k.address, statement: proofStatement('your_handle_goes_here', k.address), uri: 'https://dogejs.com/x/proof/', network: 'mainnet',
      nonce: '0123456789abcdef0123456789abcdef', issuedAt: issued, expirationTime: new Date(issued.getTime() + 600_000), ...over,
    });
    return { address: k.address, fields: parseSignInMessage(msg), signature: signMessage(msg, k.wif) };
  };
  it('turns a good answer into a verifiable record', () => {
    const r = recordFromSignIn('your_handle_goes_here', k.address, fieldsFor(), HOSTS);
    expect(r.ok).toBe(true);
    if (r.ok) expect(checkProof(r.record, HOSTS).ok).toBe(true);
  });
  it('a wallet that picked another address', () => {
    expect(recordFromSignIn('your_handle_goes_here', MAIN, fieldsFor(), HOSTS)).toEqual({ ok: false, reason: 'other_address' });
  });
  it('a different statement, uri, or extra fields', () => {
    expect(recordFromSignIn('your_handle_goes_here', k.address, fieldsFor({ statement: 'Sign in.' }), HOSTS).ok).toBe(false);
    expect(recordFromSignIn('other', k.address, fieldsFor(), HOSTS).ok).toBe(false);
    expect(recordFromSignIn('your_handle_goes_here', k.address, fieldsFor({ uri: 'https://dogejs.com/' }), HOSTS).ok).toBe(false);
    expect(recordFromSignIn('your_handle_goes_here', k.address, fieldsFor({ requestId: 'x' }), HOSTS).ok).toBe(false);
    expect(recordFromSignIn('your_handle_goes_here', k.address, fieldsFor({ expirationTime: new Date(issued.getTime() + 600_500) }), HOSTS).ok).toBe(false);
  });
});

describe('post composer links', () => {
  it('encodes text and url', () => {
    const u = postIntentUrl({ text: 'Such tip & wow #Dogecoin \u{1F415}\nnew line', url: 'https://dogejs.com/x/t/#1~a~b~c' });
    expect(u.startsWith('https://x.com/intent/post?text=')).toBe(true);
    const q = new URL(u).searchParams;
    expect(q.get('text')).toBe('Such tip & wow #Dogecoin \u{1F415}\nnew line');
    expect(q.get('url')).toBe('https://dogejs.com/x/t/#1~a~b~c');
    expect(u).not.toContain('+');
    expect(u).toContain('%23Dogecoin');
  });
  it('refuses posts over 280 and non-web urls', () => {
    expect(() => postIntentUrl({ text: 'a'.repeat(281) })).toThrow();
    expect(() => postIntentUrl({ text: 'a'.repeat(257), url: 'https://dogejs.com/' })).toThrow();
    expect(() => postIntentUrl({ text: 'ok', url: 'javascript:alert(1)' })).toThrow();
    expect(followIntentUrl('your_handle_goes_here')).toBe('https://x.com/intent/follow?screen_name=your_handle_goes_here');
    expect(() => followIntentUrl('a b')).toThrow();
  });
  it('counts like X', () => {
    expect(xLength('hello')).toBe(5);
    expect(xLength('hello', 1)).toBe(5 + 1 + 23);
    expect(xLength('\u{1F415}')).toBe(2);
    expect(xLength('\u{1F469}\u200D\u{1F680}')).toBe(2);
    expect(xLength('\u65E5\u672C')).toBe(4);
    expect(xLength('\u00E9t\u00E9')).toBe(3);
  });
  it('every text we prefill is comfortably under the limit with its link', () => {
    const longAddr = MAIN;
    const texts = [
      pinnedPost(), proofPost('a'.repeat(15), longAddr), pricePost('A very long thing with a long name is 162,000,000 DOGE.', 'To the moon. Wow.'),
      wowPost('such '.repeat(80)), lockPost('f'.repeat(64), 9999), winnersPost(Array.from({ length: 100 }, (_, i) => '@winner_number' + i), 'a'.repeat(64)),
      winnersPost(['@a'], 'b'.repeat(64)), fitPost('\u{1F415}'.repeat(300), true),
    ];
    for (const t of texts) {
      expect(xLength(t, 1), t).toBeLessThanOrEqual(240);
      expect(() => postIntentUrl({ text: t, url: 'https://dogejs.com/x/' })).not.toThrow();
    }
    expect(winnersPost(['@a', '@b'], 'c'.repeat(64))).toContain('@a @b');
    expect(winnersPost(Array.from({ length: 60 }, (_, i) => '@w' + i), 'c'.repeat(64))).toMatch(/and \d+ more/);
  });
});

describe('safety filter', () => {
  const r13 = (s: string) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
  it('blocks slurs, insults and threats, also disguised', () => {
    for (const w of ['shpx', 'snttbg', 'ergneq', 'phag', 'avttre', 'vqvbg']) expect(isBlockedWord(r13(w)), w).toBe(true);
    expect(isBlockedText('you are an ' + r13('vqvbg'))).toBe(true);
    expect(isBlockedText(r13('shhhhhpx') + ' this')).toBe(true);
    expect(isBlockedText('f.' + r13('h.p.x'))).toBe(true);
    expect(isBlockedText(r13('shpx').toUpperCase())).toBe(true);
    expect(isBlockedText(r13('ny') + '3' + r13('j'))).toBe(false); // "al3w" is not a word we block
    expect(isBlockedText(r13('xvyy lbhefrys'))).toBe(true);
    expect(isBlockedText('go ' + r13('qvr') + ' in a fire')).toBe(true);
    expect(isBlockedText(r13('fu1g'))).toBe(true);
  });
  it('does not block ordinary words that contain short entries', () => {
    for (const t of ['class assignment', 'grass', 'passion', 'Scunthorpe', 'cocktail party', 'hang out tonight', 'the rocket launch was a blast', 'raccoon', 'spicy taco', 'Egypt trip', 'night', 'therapist', 'torpedo', 'as cool as ice', 'gas fees', 'Bob', 'to the moon']) {
      expect(isBlockedText(t), t).toBe(false);
    }
  });
});

describe('doge-speak', () => {
  it('is deterministic and changes with the round', () => {
    const a = dogeSpeak('We launched the new rocket today and it was amazing');
    const b = dogeSpeak('We launched the new rocket today and it was amazing');
    expect(a).toEqual(b);
    const c = dogeSpeak('We launched the new rocket today and it was amazing', 1);
    expect(c).not.toEqual(a);
    if (a.ok) {
      expect(a.lines.length).toBe(5);
      for (const l of a.lines) {
        expect(l).toMatch(/^(wow\. )?((such|much|very|so|many) [\p{L}\p{N}]+\. )+/u);
        expect(l.endsWith('.')).toBe(true);
      }
    }
  });
  it('uses only the input words plus its own vocabulary', () => {
    const own = new Set(['such', 'much', 'very', 'so', 'many', 'wow', 'amaze', 'excite', 'doge', 'happy']);
    for (const s of ['Pizza night with friends', 'Our tiny shop now takes Dogecoin', 'Launching the caf\u00E9 on Friday', '\u65E5\u672C \u3067 \u30C9\u30FC\u30B8']) {
      const res = dogeSpeak(s, 3);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      const allowed = new Set([...own, ...contentWords(s)]);
      for (const l of res.lines) for (const w of l.replace(/\./g, '').split(' ')) expect(allowed.has(w), `${w} in ${l}`).toBe(true);
    }
  });
  it('drops mentions, links and hashtags signs; never inserts names', () => {
    const res = dogeSpeak('thanks @someone for https://example.com/x the #moon rocket');
    expect(res.ok).toBe(true);
    if (res.ok) for (const l of res.lines) expect(l).not.toMatch(/@|https?:|example|#/);
  });
  it('refuses unfriendly input and says why', () => {
    const r = dogeSpeak('you are a total ' + 'vqvbg'.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97)));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/friendly/);
  });
  it('handles empty, stopword-only and over-long input', () => {
    expect(dogeSpeak('   ').ok).toBe(false);
    const q = dogeSpeak('it is what it is');
    expect(q.ok && q.lines.length > 0).toBe(true);
    expect(dogeSpeak('a'.repeat(201)).ok).toBe(false);
  });
  it('word classes', () => {
    expect(kindOf('amazing')).toBe('adj');
    expect(kindOf('rockets')).toBe('plural');
    expect(kindOf('launching')).toBe('ing');
    expect(kindOf('launched')).toBe('ed');
    expect(kindOf('rocket')).toBe('noun');
    expect(kindOf('glass')).toBe('noun');
  });
  it('never emits a blocked word over many sentences and rounds', () => {
    const words = ['moon', 'rocket', 'coffee', 'shop', 'happy', 'launch', 'dog', 'friends', 'pizza', 'tips', 'wallet', 'party'];
    for (let i = 0; i < 200; i++) {
      const s = Array.from({ length: 3 + (i % 5) }, (_, j) => words[(i * 7 + j * 3) % words.length]).join(' ');
      const r = dogeSpeak(s, i % 4);
      expect(r.ok).toBe(true);
      if (r.ok) for (const l of r.lines) expect(isBlockedText(l)).toBe(false);
    }
  });
});

describe('price math (integers only)', () => {
  it('parses many ways of writing a price', () => {
    expect(parsePriceText('a coffee, $4.50')).toEqual({ item: 'a coffee', currency: 'USD', minor: 450n });
    expect(parsePriceText('A rocket launch, $67 million')).toEqual({ item: 'A rocket launch', currency: 'USD', minor: 6_700_000_000n });
    expect(parsePriceText('pizza 18')).toEqual({ item: 'pizza', currency: 'USD', minor: 1800n });
    expect(parsePriceText('\u20AC3,50 croissant')).toEqual({ item: 'croissant', currency: 'EUR', minor: 350n });
    expect(parsePriceText('new car costs 48,000 USD')).toEqual({ item: 'new car', currency: 'USD', minor: 4_800_000n });
    expect(parsePriceText('flat 1.234,56 EUR')?.minor).toBe(123_456n);
    expect(parsePriceText('\u00A39.99 lunch')?.currency).toBe('GBP');
    expect(parsePriceText('C$5 donut')?.currency).toBe('CAD');
    expect(parsePriceText('$5 donut', 'AUD')?.currency).toBe('AUD');
    expect(parsePriceText('$15k boat')?.minor).toBe(1_500_000n);
    expect(parsePriceText('gum 0.999')?.minor).toBe(100n);
    expect(parsePriceText('no price here')).toBeNull();
    expect(parsePriceText('$0')).toBeNull();
    expect(parsePriceText('$99999999999999999 thing')).toBeNull();
    expect(parseAmount('1,2,3')).toBeNull();
    for (const p of PRESETS) expect(parsePriceText(p.text), p.text).not.toBeNull();
  });
  it('converts without floats, half up', () => {
    // $4.50 at $0.08 = 56.25 DOGE
    expect(minorToKoinu(450n, 8_000_000n)).toBe(5_625_000_000n);
    // 1 cent at $0.03 = 0.333333333.. DOGE -> 33,333,333 koinu
    expect(minorToKoinu(1n, 3_000_000n)).toBe(33_333_333n);
    // half up: 2 cents at 0.12 = 0.1666666666 -> 16,666,667
    expect(minorToKoinu(2n, 12_000_000n)).toBe(16_666_667n);
    expect(() => minorToKoinu(1n, 0n)).toThrow();
    // huge values stay exact
    expect(minorToKoinu(1_000_000_000_000_000n, 1n)).toBe(10n ** 29n);
  });
  it('friendly amounts and words', () => {
    expect(friendlyDoge(5_625_000_000n)).toBe('56');
    expect(friendlyDoge(560_000_000n)).toBe('5.6');
    expect(friendlyDoge(500_000_000n)).toBe('5');
    expect(friendlyDoge(25_000_000n)).toBe('0.25');
    expect(friendlyDoge(1n)).toBe('0.01');
    expect(friendlyDoge(99_600_000n)).toBe('1');
    expect(friendlyDoge(16_200_000_000_000_000n)).toBe('162,000,000');
    expect(friendlyDoge(123_456_000_000_000_000n)).toBe('1.2 billion');
    expect(headline('a coffee', 5_625_000_000n)).toBe('A coffee is 56 DOGE.');
    expect(headline('new sneakers', 5_625_000_000n)).toBe('New sneakers are 56 DOGE.');
    expect(headline('', 100_000_000n)).toBe('That is 1 DOGE.');
    expect(tagline(5_625_000_000n)).toBe('Much affordable.');
    expect(formatFiat(450n, 'USD')).toBe('$4.50');
    expect(formatFiat(6_700_000_000n, 'EUR')).toBe('\u20AC67,000,000');
    expect(formatRate(8_012_345n, 'USD')).toBe('1 DOGE = $0.0801');
    expect(formatRate(41_320_000n, 'GBP')).toBe('1 DOGE = \u00A30.4132');
  });
});

describe('fair draw', () => {
  const list = parseEntries('@Alice\nbob\n@alice\n' + MAIN + '\nnot a handle!\nme please @carol and @dave, ' + TEST + '\n\n email@x.com');
  it('cleans, de-duplicates and sorts', () => {
    expect(list.entries.map((e) => e.id)).toEqual([MAIN, '@alice', '@bob', '@carol', '@dave', TEST].sort());
    expect(list.duplicates).toBe(1);
    expect(list.invalid).toEqual(['not a handle!', 'email@x.com']);
  });
  it('commit and reveal', () => {
    const seed = newSeed();
    expect(seed).toMatch(/^[0-9a-f]{64}$/);
    const c = commitment(seed);
    expect(revealMatches(seed, c)).toBe(true);
    expect(revealMatches(seed.replace(/^./, (x) => (x === 'a' ? 'b' : 'a')), c)).toBe(false);
    // the fingerprint is sha256 of the hex text, as `printf %s SEED | sha256sum` gives
    expect(commitment('0'.repeat(64))).toBe('60e05bd1b195af2f94112fa7197a5c88289058840ce7c6df9693756bc6250f55');
  });
  it('is reproducible and independent of the pasted order', () => {
    const seed = 'ab'.repeat(32);
    const a = draw(seed, list.entries, 3);
    const shuffled = parseEntries([...list.entries].reverse().map((e) => e.id).join('\n')).entries;
    expect(draw(seed, shuffled, 3)).toEqual(a);
    expect(new Set(a.winners.map((w) => w.id)).size).toBe(3);
    expect(draw('cd'.repeat(32), list.entries, 3).winners).not.toEqual(a.winners);
    expect(a.listHash).toBe(listFingerprint(list.entries));
    expect(draw(seed, list.entries, 99).winners.length).toBe(list.entries.length);
  });
  it('a known answer (so other implementations can check theirs)', () => {
    const e = parseEntries('@a @b @c @d @e').entries;
    const r = draw('0'.repeat(64), e, 2);
    expect(r.winners.map((w) => w.id)).toMatchSnapshot();
  });
  it('uniform: every entry wins equally often, at every position', () => {
    const e = parseEntries('@a @b @c @d @e').entries;
    const N = 20_000;
    const firsts = new Map<string, number>();
    const seconds = new Map<string, number>();
    for (let i = 0; i < N; i++) {
      const seed = i.toString(16).padStart(64, '0');
      const w = draw(seed, e, 2).winners;
      firsts.set(w[0]!.id, (firsts.get(w[0]!.id) ?? 0) + 1);
      seconds.set(w[1]!.id, (seconds.get(w[1]!.id) ?? 0) + 1);
    }
    const chi = (m: Map<string, number>) => [...m.values()].reduce((s, o) => s + (o - N / 5) ** 2 / (N / 5), 0);
    // 4 degrees of freedom: p = 0.001 at 18.47
    expect(chi(firsts)).toBeLessThan(18.47);
    expect(chi(seconds)).toBeLessThan(18.47);
    expect(firsts.size).toBe(5);
  });
  it('rejection sampling has no modulo bias for awkward sizes', () => {
    const s = new HashStream(new Uint8Array(32));
    const n = 3;
    const counts = [0, 0, 0];
    for (let i = 0; i < 30_000; i++) counts[s.below(n)]!++;
    const chi = counts.reduce((a, o) => a + (o - 10_000) ** 2 / 10_000, 0);
    expect(chi).toBeLessThan(13.82); // 2 dof, p = 0.001
    expect(() => s.below(0)).toThrow();
  });
  it('check links', () => {
    const seed = 'ef'.repeat(32);
    const f = encodeCheck(seed, 3, 'a'.repeat(64));
    expect(decodeCheck('#' + f)).toEqual({ seed, count: 3, listPrefix: 'a'.repeat(16) });
    expect(decodeCheck(f.replace(/~/g, '%7E'))).toEqual({ seed, count: 3, listPrefix: 'a'.repeat(16) });
    expect(decodeCheck(f + 'x')).toBeNull();
    expect(decodeCheck('c~' + seed + '~0~' + 'a'.repeat(16))).toBeNull();
    expect(decodeCheck('c~' + seed + '~101~' + 'a'.repeat(16))).toBeNull();
  });
  it('verifyDraw re-runs a draw like a checker, from a list or pasted text', () => {
    const seed = 'ab'.repeat(32);
    const a = draw(seed, list.entries, 3);
    const text = [...list.entries].reverse().map((e) => e.id).join('\n');
    const v = verifyDraw({ seed: seed.toUpperCase() + ' ', entries: text, count: 3, commit: commitment(seed), listPrefix: a.listHash.slice(0, 16) });
    expect(v).toEqual({ ok: true, winners: a.winners, listHash: a.listHash, commit: a.commit, commitMatches: true, listMatches: true });
    const none = verifyDraw({ seed, entries: list.entries, count: 3 });
    expect(none.ok && none.commitMatches === null && none.listMatches === null).toBe(true);
  });
  it('verifyDraw reports a wrong fingerprint, another list and bad input, never throws', () => {
    const seed = 'ab'.repeat(32);
    const other = verifyDraw({ seed, entries: list.entries.slice(1), count: 2, commit: commitment('cd'.repeat(32)), listPrefix: listFingerprint(list.entries).slice(0, 16) });
    expect(other.ok && other.commitMatches === false && other.listMatches === false).toBe(true);
    expect(verifyDraw({ seed, entries: list.entries, count: 2, listPrefix: 'xyz' })).toMatchObject({ ok: true, listMatches: false });
    expect(verifyDraw({ seed: 'ab', entries: list.entries, count: 2 })).toEqual({ ok: false, reason: 'bad_seed' });
    expect(verifyDraw({ seed, entries: list.entries, count: 0 })).toEqual({ ok: false, reason: 'bad_count' });
    expect(verifyDraw({ seed, entries: list.entries, count: 101 })).toEqual({ ok: false, reason: 'bad_count' });
    expect(verifyDraw({ seed, entries: 'not a handle!', count: 1 })).toEqual({ ok: false, reason: 'no_entries' });
    expect(verifyDraw({ seed, entries: [], count: 1 })).toEqual({ ok: false, reason: 'no_entries' });
  });
});

describe('payout CSV', () => {
  it('writes what the command line (and Pay many) reads', () => {
    const csv = payoutCsv([
      { address: MAIN, koinu: 2_500_000_000n, label: 'Giveaway winner 1' },
      { address: 'D596YFweJQuHY1BbjazZYmAbt8jJPbKehC', koinu: 1_000_000n, label: '=cmd, "quoted"' },
    ]);
    expect(csv).toBe(`address,amount,label\n${MAIN},25,Giveaway winner 1\nD596YFweJQuHY1BbjazZYmAbt8jJPbKehC,0.01,"'=cmd, ""quoted"""\n`);
    const parsed = parsePayoutCsv(csv, getNetwork('mainnet'), { allowDuplicates: false });
    expect(parsed.issues).toEqual([]);
    expect(parsed.rows.map((r) => r.amountKoinu)).toEqual([2_500_000_000n, 1_000_000n]);
  });
  it('amounts', () => {
    expect(dogeDecimal(12_345_678_910n)).toBe('123.4567891');
    expect(parseDoge('25')).toBe(2_500_000_000n);
    expect(parseDoge('2,5')).toBe(250_000_000n);
    expect(parseDoge('0.001')).toBeNull();
    expect(parseDoge('1e3')).toBeNull();
    expect(parseDoge('-1')).toBeNull();
    expect(() => payoutCsv([{ address: MAIN, koinu: 1n, label: '' }])).toThrow();
    expect(csvEscape('@x')).toBe("'@x");
  });
});

describe('text', () => {
  it('cleans hidden characters but keeps emoji joiners', () => {
    expect(cleanText('a\u202Eb\u200Bc <x>')).toBe('abc x');
    expect(cleanText('\u{1F469}\u200D\u{1F680}')).toBe('\u{1F469}\u200D\u{1F680}');
    expect(clipText('\u{1F415}\u{1F415}\u{1F415}', 2)).toBe('\u{1F415}\u2026');
  });
  it('proof links point at the proof page', () => {
    const r = signed('your_handle_goes_here', key());
    expect(proofLink(r).startsWith('https://dogejs.com/x/proof/#1~your_handle_goes_here~')).toBe(true);
    expect(bioLine(r)).not.toContain(r.proof!.nonce);
  });
});

describe('aa6: round AA additions', () => {
  it('cleanHandleInput strips @, urls, spaces and invisible characters', async () => {
    const m = await import('../src/index.js');
    expect(m.cleanHandleInput('  @@Doge Js_demo ')).toBe('DogeJs_demo');
    expect(m.cleanHandleInput('https://x.com/your_handle_goes_here?s=20')).toBe('your_handle_goes_here');
    expect(m.cleanHandleInput('twitter.com/@name/')).toBe('name');
    expect(m.cleanHandleInput('na​me.')).toBe('name');
    expect(m.cleanHandleInput('')).toBe('');
  });
  it('handleFeedback: ok, too long, bad character, short note', async () => {
    const m = await import('../src/index.js');
    expect(m.handleFeedback('@your_handle_goes_here')).toEqual({ ok: true, handle: 'your_handle_goes_here', note: '' });
    const s = m.handleFeedback('ab');
    expect(s.ok && s.note).toMatch(/rare/);
    const l = m.handleFeedback('a'.repeat(16));
    expect(!l.ok && l.hint).toMatch(/at most 15/);
    const b = m.handleFeedback('na-me');
    expect(!b.ok && b.hint).toMatch(/"-"/);
    expect(m.handleFeedback('').ok).toBe(false);
  });
  it('parsePostUrl gives specific messages', async () => {
    const m = await import('../src/index.js');
    const why = (u: string) => {
      const r = m.parsePostUrl(u, 'me');
      return r.ok ? 'ok' : r.reason;
    };
    expect(why('https://t.co/abc123')).toMatch(/t\.co/);
    expect(why('https://x.com/i/status/123456')).toMatch(/who posted/);
    expect(why('https://x.com/me')).toMatch(/profile/);
    expect(why('https://x.com/home')).toMatch(/page on X/);
    expect(why('https://x.com/hashtag/doge')).toMatch(/hashtag/);
    expect(why('https://example.com/me/status/1')).toMatch(/x\.com/);
    expect(why('https://x.com/other/status/1')).toMatch(/@other/);
    expect(why('https://x.com/ME/status/123?s=20')).toBe('ok');
    expect(why('Check this https://x.com/me/status/77.')).toBe('ok');
    expect(why('my proof post')).toMatch(/not a link/);
  });
  it('postMeter counts links as 23 and flags over 280', async () => {
    const m = await import('../src/index.js');
    expect(m.postMeter('hello', 1)).toMatchObject({ used: 5 + 23 + 1, left: 280 - 29, over: false });
    expect(m.postMeter('a'.repeat(270), 1).over).toBe(true);
  });
  it('tippedPost stays under the limit and names the handle', async () => {
    const m = await import('../src/index.js');
    const t = m.tippedPost('your_handle_goes_here', '25');
    expect(t).toContain('@your_handle_goes_here 25 DOGE');
    expect(m.xLength(t, 1)).toBeLessThanOrEqual(m.OUR_LIMIT);
    expect(m.isBlockedText(t)).toBe(false);
  });
  it('speak tone: default unchanged, mild shorter, very longer, all safe', async () => {
    const m = await import('../src/index.js');
    const s = 'We launched our tiny coffee shop with amazing fresh bread today';
    const base = m.dogeSpeak(s, 0);
    expect(m.dogeSpeak(s, 0, 5, 1)).toEqual(base);
    const mild = m.dogeSpeak(s, 0, 5, 0);
    const very = m.dogeSpeak(s, 0, 5, 2);
    if (!mild.ok || !very.ok || !base.ok) throw new Error('x');
    const avg = (l: string[]) => l.reduce((a, b) => a + b.length, 0) / l.length;
    expect(avg(mild.lines)).toBeLessThan(avg(base.lines));
    expect(avg(very.lines)).toBeGreaterThan(avg(base.lines));
    for (const t of [0, 1, 2] as const) for (let r = 0; r < 12; r++) {
      const x = m.dogeSpeak(s, r, 5, t);
      if (x.ok) for (const l of x.lines) expect(m.isBlockedText(l)).toBe(false);
    }
    expect(m.dogeSpeak('fuck this', 0, 5, 2).ok).toBe(false);
  });
  it('price text: word currencies, rent, new presets parse', async () => {
    const m = await import('../src/index.js');
    expect(m.parsePriceText('lunch 12 euros')).toMatchObject({ item: 'lunch', currency: 'EUR', minor: 1200n });
    expect(m.parsePriceText('a beer 4 quid')).toMatchObject({ currency: 'GBP', minor: 400n });
    expect(m.parsePriceText('Rent, $1,450 a month')).toMatchObject({ item: 'Rent', minor: 145000n });
    expect(m.parsePriceText('4,50 €')?.minor).toBe(450n);
    expect(m.parsePriceText('five bucks')).toBeNull();
    for (const p of m.PRESETS) expect(m.parsePriceText(p.text)).not.toBeNull();
  });
  it('parseEntries reports blanks and invalid counts', async () => {
    const m = await import('../src/index.js');
    const r = m.parseEntries('@a_b\n\n@a_b\nnot valid here!\n\n@c_d');
    expect(r.entries.map((e) => e.id)).toEqual(['@a_b', '@c_d']);
    expect(r.duplicates).toBe(1);
    expect(r.blanks).toBe(2);
    expect(r.invalidCount).toBe(1);
  });
  it('pushRecent / readRecent', async () => {
    const m = await import('../src/index.js');
    expect(m.pushRecent(['a', 'b', 'c'], 'b', (x) => x, 3)).toEqual(['b', 'a', 'c']);
    expect(m.pushRecent(['a', 'b', 'c'], 'd', (x) => x, 3)).toEqual(['d', 'a', 'b']);
    const isS = (x: unknown): x is string => typeof x === 'string';
    expect(m.readRecent('["a",1,"b"]', isS)).toEqual(['a', 'b']);
    expect(m.readRecent('{bad', isS)).toEqual([]);
    expect(m.readRecent(null, isS)).toEqual([]);
  });
  it('crop: sourceRect and drag stay inside the photo; colour helpers', async () => {
    const m = await import('../src/index.js');
    const r = m.sourceRect(1000, 500, { zoom: 1, cx: 0.5, cy: 0.5 });
    expect(r).toEqual({ sx: 250, sy: 0, size: 500 });
    const z = m.sourceRect(1000, 500, { zoom: 2, cx: 0, cy: 2 });
    expect(z.sx).toBe(0);
    expect(z.sy + z.size).toBeLessThanOrEqual(500);
    const d = m.drag({ zoom: 1, cx: 0.5, cy: 0.5 }, 1000, 500, -10000, 0, 200);
    expect(m.sourceRect(1000, 500, d).sx + 500).toBeLessThanOrEqual(1000);
    expect(m.parseColor('fc0')).toBe('#ffcc00');
    expect(m.parseColor('#GG0000')).toBeNull();
    expect(m.inkOn('#FDC606')).toBe('#2F220C');
    expect(m.inkOn('#1B1408')).toBe('#FFFFFF');
  });
  it('old tip and proof links still decode', async () => {
    const m = await import('../src/index.js');
    const link = m.encodeRecord({ handle: 'your_handle_goes_here', address: 'D5gQXhFzicJixd4GXiiJLuZkvq8b4FUwER', network: 'mainnet' });
    expect(m.decodeLink('https://dogejs.com/x/t/#' + link)).toMatchObject({ ok: true });
    expect(m.decodeRecord('#1~your_handle_goes_here~D5gQXhFzicJixd4GXiiJLuZkvq8b4FUwER~00000000').ok).toBe(false);
  });
});

describe('example handles (af2)', () => {
  it('accepts only the documented example names over 15 characters', async () => {
    const x = await import('../src/index.js');
    for (const ok of ['your_handle_goes_here', 'Your_Handle_Goes_Here', 'example_winner_one', 'example_entrant_twelve']) {
      expect(x.isHandle(ok), ok).toBe(true);
      expect(x.parseHandle('@' + ok), ok).toBe(ok);
      expect(x.handleFeedback('https://x.com/' + ok)).toMatchObject({ ok: true, handle: ok });
    }
    // real input is checked exactly as before: at most 15 letters, digits or "_"
    for (const bad of ['sixteen_chars_ab', 'yourhandlegoeshere', 'your_1_handle_here', 'example_' + 'a_'.repeat(12) + 'b']) {
      expect(x.parseHandle(bad), bad).toBe(null);
    }
    expect(x.parseHandle('dogecoin_fan_15')).toBe('dogecoin_fan_15');
    expect(x.handleFeedback('sixteen_chars_ab')).toEqual({ ok: false, hint: 'X usernames have at most 15 characters (this has 16).' });
    expect(x.handleFeedback('')).toMatchObject({ ok: false });
  });
  it('round-trips a tip link, a post link and a giveaway list with example names', async () => {
    const x = await import('../src/index.js');
    const f = x.encodeRecord({ handle: 'your_handle_goes_here', address: MAIN, network: 'mainnet' });
    expect(x.decodeRecord(f)).toMatchObject({ ok: true, record: { handle: 'your_handle_goes_here' } });
    expect(x.parsePostUrl('https://x.com/Your_Handle_Goes_Here/status/42', 'your_handle_goes_here')).toEqual({ ok: true, id: '42' });
    expect(x.parsePostUrl('https://x.com/sixteen_chars_ab/status/42', 'sixteen_chars_ab').ok).toBe(false);
    const list = x.parseEntries('@example_winner_one\nexample_winner_two\nthanks @example_entrant_three and @sixteen_chars_abc!\n@real_name');
    expect(list.entries.map((e) => e.id)).toEqual(['@example_entrant_three', '@example_winner_one', '@example_winner_two', '@real_name']);
    expect(x.followIntentUrl('your_handle_goes_here')).toBe('https://x.com/intent/follow?screen_name=your_handle_goes_here');
    expect(() => x.followIntentUrl('sixteen_chars_ab')).toThrow();
  });
});
