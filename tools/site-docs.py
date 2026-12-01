#!/usr/bin/env python3
"""Writes the screenshot strip and the "For developers" section of the Doge on X pages (site/x/).

Usage: python3 tools/site-docs.py /path/to/site
The code blocks come from examples/*.mjs and their recorded output from examples/*.out (run `npm run examples`
first; it fails when an output changed). Everything between <!-- xk:show --> ... <!-- /xk:show --> and
<!-- xk:docs --> ... <!-- /xk:docs --> is rewritten; nothing else in the pages is touched. Running it twice changes nothing.
"""
import html, os, re, sys

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EX = os.path.join(PKG, 'examples')
SITE = sys.argv[1] if len(sys.argv) > 1 else '../website/site'
V = '?v=202611281706'
REPO = 'https://github.com/DogeJS-Dev/doge-on-x'
SITE_REPO = 'https://github.com/DogeJS-Dev/website'
E = html.escape

# ---------------------------------------------------------------- small HTML helpers
KW = r'\b(?:import|from|export|const|let|var|function|return|if|else|for|of|in|new|await|async|throw|try|catch|class|typeof|null|true|false|undefined)\b'
TOK = re.compile(r'(?P<c>//[^\n]*|<!--.*?-->)|(?P<s>\'(?:\\.|[^\'\\\n])*\'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(?P<k>' + KW + ')', re.S)


def hl(src, lang):
    if lang in ('Output', 'Text', 'Shell', 'CSV'):
        return E(src)
    out, pos = [], 0
    for m in TOK.finditer(src):
        out.append(E(src[pos:m.start()]))
        out.append(f'<span class="{m.lastgroup}">{E(m.group())}</span>')
        pos = m.end()
    out.append(E(src[pos:]))
    return ''.join(out)


def code(src, lang='JavaScript', copy=True):
    btn = '<button type="button">Copy</button>' if copy else ''
    return f'<div class="u-code"><div class="bar"><span>{lang}</span>{btn}</div><pre tabindex="0"><code>{hl(src.rstrip(), lang)}</code></pre></div>'


def output(src):
    return f'<div class="u-code xk-outcode"><div class="bar"><span>Output</span></div><pre tabindex="0"><code>{E(src.rstrip())}</code></pre></div>'


def example(name, title, intro, file_label=None):
    src = open(os.path.join(EX, name)).read()
    out = open(os.path.join(EX, re.sub(r'\.(mjs|html)$', '.out', name))).read()
    lang = 'HTML' if name.endswith('.html') else 'JavaScript'
    run = 'Open it in a browser' if name.endswith('.html') else f'<code>node examples/{name}</code>'
    return (f'<h3>{title}</h3><p>{intro} File <a href="{REPO}/blob/main/examples/{name}"><code>examples/{name}</code></a>; run: {run}.</p>'
            + code(src, lang) + output(out))


def table(head, rows):
    th = ''.join(f'<th scope="col">{h}</th>' for h in head)
    tr = ''.join('<tr>' + ''.join(f'<td data-label="{E(re.sub("<[^>]+>", "", head[i]))}">{c}</td>' for i, c in enumerate(r)) + '</tr>' for r in rows)
    return f'<div class="u-tablewrap"><table><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table></div>'


def c(s):
    return f'<code>{E(s)}</code>'


# ---------------------------------------------------------------- API reference (checked against src/*.ts)
REF = {
    'text': [
        ('cleanText(input)', 'string', 'One line of plain text: hidden, control and bidirectional characters and &lt; &gt; removed, spaces collapsed, NFC. Used on everything taken from a link or a person.'),
        ('clipText(s, max)', 'string', 'Cuts to at most <code>max</code> user-visible characters (an emoji is never split) and adds an ellipsis when cut.'),
        ('graphemes(s)', 'string[]', 'User-visible characters (Intl.Segmenter when present).'),
        ('codePoints(s)', 'number', 'Number of Unicode code points.'),
        ('groupDigits(digits)', 'string', '"1234567" to "1,234,567".'),
    ],
    'crc': [
        ('crc32(bytes)', 'number', 'CRC-32 (IEEE) of bytes.'),
        ('crcHex(s)', 'string', 'CRC-32 of the UTF-8 bytes of <code>s</code> as 8 lowercase hex digits: the last field of a link. Catches cut or garbled links; it is not a signature.'),
    ],
    'handle': [
        ('parseHandle(input)', 'string | null', 'Reads "@your_handle_goes_here", "your_handle_goes_here", "x.com/your_handle_goes_here" or "https://twitter.com/your_handle_goes_here" as a handle (1 to 15 of A-Z a-z 0-9 _), or null. Example names longer than 15 characters that start with your_ or example_ (like your_handle_goes_here) are also accepted: X never issues them, so docs can use them safely.'),
        ('handleHint(input)', 'string', 'A plain sentence saying what is wrong with a handle that is not valid yet.'),
        ('sameHandle(a, b)', 'boolean', 'Compares two handles without case, as X does.'),
        ('profileUrl(handle)', 'string', '<code>https://x.com/&lt;handle&gt;</code>'),
        ('parsePostUrl(input, handle)', '{ ok: true, id } | { ok: false, reason }', 'Accepts only an https x.com or twitter.com status link whose path names the same handle (any case). Refuses look-alike hosts, user:password@, other ports and non-status paths.'),
        ('postUrl(handle, id)', 'string', '<code>https://x.com/&lt;handle&gt;/status/&lt;id&gt;</code>'),
        ('HANDLE_RE', 'RegExp', '<code>/^[A-Za-z0-9_]{1,15}$/</code>'),
    ],
    'address': [
        ('addressNetwork(address)', "'mainnet' | 'testnet' | null", 'The network of a valid Dogecoin address (checksum checked by @dogejs/core), or null.'),
        ('addressHint(value)', 'string', 'A plain sentence for an address that is not valid yet (too short, another coin, spaces...).'),
        ('looksSecret(value)', 'boolean', 'True for a private key (WIF, hex), an extended private key or a recovery phrase. The pages clear such input and never keep it.'),
    ],
    'codec': [
        ('encodeRecord(record)', 'string', 'The link fragment (the part after #) for a record, with or without a proof. Throws on a field that is not valid.'),
        ('decodeRecord(fragment)', 'Decoded', 'Reads a fragment (with or without "#"). Strict: one spelling per value, otherwise <code>{ ok: false, reason }</code>. Only %7E is undone.'),
        ('decodeLink(link)', 'Decoded', 'Same, from a whole link or just the fragment. Only the fragment is read, so copies of the pages on other hosts read the same links. New in 0.2.0.'),
        ('decodeProblem(reason)', 'string', 'Plain words for a refused link.'),
        ('sigToUrl(sig) / sigFromUrl(s)', 'string | null', '88-character base64 signature to the 87-character base64url form in links and back; null when not canonical.'),
        ('isB64Sig(s)', 'boolean', 'True for a canonical 65-byte base64 signature.'),
        ('originOf(host)', 'string', 'https://host, or http:// for localhost and 127.0.0.1 (local testing).'),
        ('VERSION, MAX_FRAGMENT, DOGEJS_HOST, MAX_EXPIRES', "'1', 600, 'dogejs.com', 86400", 'Format version, longest fragment read, the default host, longest challenge expiry in seconds.'),
        ('XRecord, Proof, Decoded', 'types', '<code>{ handle, address, network, proof? }</code>; <code>{ host, nonce, issued, expires, signature, post }</code>; <code>{ ok: true, record } | { ok: false, reason }</code>.'),
    ],
    'proof': [
        ('proofStatement(handle, address)', 'string', '<code>I am @handle on X. My Dogecoin address is D....</code>'),
        ('proofMessage(record)', 'string', 'The exact Sign in with Doge text the wallet signs for a record with a proof.'),
        ('checkProof(record, allowedHosts?)', 'ProofCheck', 'Rebuilds the text and verifies the signature at the signing time. Default hosts: ["dogejs.com"]. Never throws; reasons: none, other_site, not_p2pkh, bad_signature, malformed.'),
        ('hasProofBadge(record, allowedHosts?)', 'boolean', 'The tip-page rule: a valid signature for this handle and address and a post id.'),
        ('proofProblem(reason)', 'string', 'Plain words for a failed check.'),
        ('challengeAttrs(handle, address, network, host)', 'Record&lt;string, string&gt;', 'Attributes for the <code>&lt;doge-signin&gt;</code> element (statement, domain, uri, network, expires-in 600).'),
        ('recordFromSignIn(handle, address, detail, allowedHosts)', '{ ok, record } | { ok: false, reason }', 'Turns the element\'s <code>doge-signin:verified</code> detail into a record, after checking it is exactly the proof that was asked for.'),
        ('PROOF_PATH', "'/x/proof/'", 'Path in the signed URI.'),
    ],
    'intent': [
        ('postIntentUrl({ text, url? })', 'string', '<code>https://x.com/intent/post?text=...&amp;url=...</code>. Throws if it would not fit in 280 (X\'s count) or the url is not http(s).'),
        ('followIntentUrl(handle)', 'string', '<code>https://x.com/intent/follow?screen_name=...</code>'),
        ('xLength(text, urls?)', 'number', 'Length as X counts it: most Latin characters 1, CJK and emoji 2, each link 23.'),
        ('fitPost(text, hasUrl, limit?)', 'string', 'Cuts a text at a word so text plus link fits <code>limit</code> (default 240), ending with an ellipsis.'),
        ('POST_LIMIT, URL_WEIGHT, OUR_LIMIT', '280, 23, 240', 'X\'s limit, the weight of a link, the limit our texts keep to.'),
    ],
    'links': [
        ('tipLink(record, base?)', 'string', '<code>base + /x/t/# + fragment</code>; base defaults to https://dogejs.com.'),
        ('proofLink(record, base?)', 'string', '<code>base + /x/proof/# + fragment</code>.'),
        ('bioLine(record, base?)', 'string', '<code>Tips in Dogecoin: dogejs.com/x/t/#...</code>, always without the proof so it stays short.'),
        ('pinnedPost(), proofPost(handle, address), pricePost(headline, line), wowPost(line), profilePost(), lockPost(commit, entries), winnersPost(winners, commit)', 'string', 'The texts the pages prefill in the composer; each stays under 240 with its link.'),
        ('SITE, PAGES', "'https://dogejs.com', { hub, tip, tipPage, proof, price, wow, profile, giveaway }", 'The site and the page paths.'),
    ],
    'speak': [
        ('dogeSpeak(input, round?, count?)', "{ ok: true, lines } | { ok: false, reason }", 'Deterministic doge-speak: same words and round, same lines. Uses only the input\'s words and a fixed vocabulary; mentions and links are dropped; at most 200 characters in.'),
        ('contentWords(input)', 'string[]', 'The words doge-speak uses, in order, lower case, without duplicates.'),
        ('kindOf(word)', "'noun' | 'verb' | 'adj'", 'Word class from a small list and English endings.'),
        ('MAX_INPUT', '200', 'Longest input.'),
    ],
    'safety': [
        ('isBlockedText(text)', 'boolean', 'True when any word is blocked (also disguised with digits, symbols or repeated letters).'),
        ('isBlockedWord(word)', 'boolean', 'One word. Ordinary words that contain a short entry (therapist, Scunthorpe) pass.'),
        ('normalizeWord(word)', 'string', 'The form the filter compares.'),
        ('FRIENDLY_REFUSAL', 'string', 'The sentence shown for refused input.'),
    ],
    'price': [
        ('parsePriceText(text, fallback?)', 'PriceInput | null', '"A coffee, $4.50" to <code>{ item, currency, minor }</code>. Understands $, C$, A$, €, £, codes, 1,234.56 and 1.234,56, k / million / billion.'),
        ('parseAmount(num, suffix?)', 'bigint | null', 'One number in minor units (cents).'),
        ('minorToKoinu(minor, priceE8)', 'bigint', 'Fiat minor units to koinu at a rate of fiat per DOGE x 1e8, rounded half up. No floats.'),
        ('friendlyDoge(koinu)', 'string', '"0.25", "5.6", "56", "1,234", "1.2 billion".'),
        ('headline(item, koinu), tagline(koinu)', 'string', '"A coffee is 56 DOGE." and a fixed fun line by size.'),
        ('formatFiat(minor, currency), formatRate(priceE8, currency)', 'string', '"$4.50"; "1 DOGE = $0.1825".'),
        ('PRESETS, SYMBOL, KOINU, MAX_MINOR, MAX_ITEM, isFiat', '', 'The six example prices, currency symbols, 100000000n, the largest price, the longest item name, a currency check.'),
    ],
    'draw': [
        ('newSeed(rand?)', 'string', '32 random bytes as 64 hex characters (crypto.getRandomValues).'),
        ('commitment(seed)', 'string', 'The fingerprint to post first: SHA-256 of the 64 hex characters (as <code>printf %s SEED | sha256sum</code>).'),
        ('revealMatches(seed, commit)', 'boolean', 'Does a revealed seed match the posted fingerprint?'),
        ('parseEntries(text)', '{ entries, invalid, duplicates }', 'One entry per line, or every @username and address found in a pasted reply; handles lower-cased with "@"; de-duplicated; sorted.'),
        ('listFingerprint(entries)', 'string', 'SHA-256 of the sorted ids joined with "\\n".'),
        ('draw(seed, entries, count)', '{ winners, listHash, commit }', 'Deterministic, order-independent draw (see the algorithm above). At most 100 winners.'),
        ('verifyDraw({ seed, entries, count, commit?, listPrefix? })', 'DrawCheck', 'Re-runs a draw like a checker and compares the seed and list fingerprints. Never throws. New in 0.2.0.'),
        ('encodeCheck(seed, count, listHash), decodeCheck(fragment)', 'string; object | null', 'The check link fragment <code>c~seed~count~list16</code>.'),
        ('HashStream', 'class', 'SHA-256 counter-mode stream; <code>below(n)</code> gives a uniform integer by rejection sampling.'),
        ('isSeed, sha256Hex, hex, MAX_ENTRIES, MAX_WINNERS', '', 'Helpers and limits (10,000 entries, 100 winners).'),
    ],
    'csv': [
        ('payoutCsv(rows)', 'string', '<code>address,amount,label</code> lines for Pay many and the command line; labels escaped against spreadsheet formulas.'),
        ('parseDoge(text)', 'bigint | null', '"25", "2.5" or "2,5" DOGE to koinu (at least 0.01 DOGE).'),
        ('dogeDecimal(koinu), csvEscape(value)', 'string', 'Plain decimal DOGE; one escaped CSV field.'),
        ('CSV_HEADER, MIN_KOINU, MAX_KOINU', '', "'address,amount,label', 1000000n, 10 billion DOGE."),
    ],
}
MODNAME = {'text': 'Text', 'crc': 'Check digits', 'handle': 'Handles and post links', 'address': 'Addresses', 'codec': 'Link format',
           'proof': 'Proofs', 'intent': 'Post composer', 'links': 'Page links and texts', 'speak': 'Doge-speak', 'safety': 'Word filter',
           'price': 'Prices', 'draw': 'Fair draw', 'csv': 'Payout file'}


def ref(mods):
    out = []
    for m in mods:
        out.append(f'<h3>{MODNAME[m]} <small class="xk-src">src/{m}.ts</small></h3>')
        out.append(table(['Export', 'Returns', 'What it does'], [[c(n), E(r) if r else '', d] for n, r, d in REF[m]]))
    return ''.join(out)


# ---------------------------------------------------------------- shared prose
INSTALL = ('<p>The package is <code>@dogejs/xkit</code>. It is not on npm yet: install it from its repository tag, then import the helpers. '
           'They are plain functions with no DOM at module level, so they run in Node 20+, in browsers and in workers.</p>'
           + code('npm install github:DogeJS-Dev/doge-on-x#v0.4.0', 'Shell')
           + code("import { tipLink, decodeLink, checkProof, draw, postIntentUrl } from '@dogejs/xkit';"))

SELFHOST = (f'<p>Everything is static files. The page scripts are built from <a href="{REPO}">DogeJS-Dev/doge-on-x</a>; the HTML and CSS of the pages '
            f'are in <a href="{SITE_REPO}">DogeJS-Dev/website</a> under <code>site/x/</code>.</p>'
            + code('git clone https://github.com/DogeJS-Dev/doge-on-x\ncd doge-on-x\nnpm install\nnpm run build      # dist/x-tip.js, x-t.js, x-proof.js, x-price.js, x-wow.js, x-profile.js, x-giveaway.js\nnpm test           # unit tests\nnpm run examples   # runs every example on this page and compares its output', 'Shell')
            + '<ol><li>Copy <code>site/x/</code> from the website repository (the product page of each tool is <code>x/&lt;tool&gt;/</code>, the tool itself <code>x/&lt;tool&gt;/app/</code>), with <code>ui.css</code>, <code>apps.css</code>, <code>styles.css</code>, <code>site.js</code>, '
              '<code>pay.js</code> (tip pages) and <code>signin.js</code> (proof page) from the site root, and the images the pages name.</li>'
              '<li>Put the built <code>dist/x-*.js</code> next to the pages as <code>site/x/x-*.js</code>.</li>'
              '<li>Serve the folder from any static host. Nothing else is needed: no database, no keys, no X API.</li></ol>'
              '<p>What changes on your own host: the pages write links for the host they are served from (so your tip links point to your copy), '
              'and proofs are signed for your host. A proof page accepts proofs signed for <code>dogejs.com</code> and for its own host, nothing else. '
              'To make another host the default for links built in code, pass it as the <code>base</code> argument of <code>tipLink</code>, '
              '<code>proofLink</code> and <code>bioLine</code>, and the hosts you accept as <code>allowedHosts</code> of <code>checkProof</code>.</p>')


def docs(page, intro, sections, root):
    nav = ''.join(f'<a href="#{sid}">{title}</a>' for sid, title, _ in sections)
    body = ''.join(f'<section id="{sid}" aria-labelledby="{sid}-h"><h2 id="{sid}-h">{title}</h2>{content}</section>' for sid, title, content in sections)
    return (f'<section class="xk-docs" id="docs" aria-labelledby="docs-h">\n  <div class="u-wrap">\n'
            f'    <div class="xk-docs-head"><p class="u-eyebrow">For developers</p><h2 id="docs-h">{intro[0]}</h2><p class="u-lead">{intro[1]}</p></div>\n'
            f'    <div class="u-doc">\n      <nav class="u-docnav" aria-label="On this page">{nav}</nav>\n      <div class="u-prose">{body}</div>\n    </div>\n  </div>\n</section>')


def faq(items):
    return ''.join(f'<h3>{q}</h3><p>{a}</p>' for q, a in items)


def links(items):
    return '<ul>' + ''.join(f'<li><a href="{h}">{t}</a></li>' for t, h in items) + '</ul>'


def show(items, root):
    lis = []
    for i, (kind, img, w, h, alt, cap) in enumerate(items):
        frame = 'u-phone' if kind == 'ph' else 'u-browser'
        lazy = '' if i < 2 else ' loading="lazy"'
        lis.append(f'<li class="{kind}"><figure><div class="{frame}"><img src="{root}images/shots/{img}.webp{V}" alt="{E(alt)}" width="{w}" height="{h}"{lazy}></div><figcaption>{cap}</figcaption></figure></li>')
    return ('<section class="xk-show" aria-label="Screenshots">\n  <div class="u-wrap">\n    <ul class="xk-shots" tabindex="0" aria-label="Screenshots, scroll sideways for more">'
            + ''.join(lis) + '</ul>\n  </div>\n</section>')


PH = (786, 1704)
CARD = (1200, 675)


def ph(img, alt, cap):
    return ('ph', img, PH[0], PH[1], alt, cap)


def br(img, alt, cap, size=CARD):
    return ('br', img, size[0], size[1], alt, cap)


# ---------------------------------------------------------------- per-page content
def read(name):
    return open(os.path.join(EX, name)).read()


TIP_OUT = read('tip-link.out').splitlines()
FRAG = TIP_OUT[0]  # 1~your_handle_goes_here~DH5y...~2805dca7

LINK_FIELDS = table(['Field', 'Value', 'Rule'], [
    ['1', c('1'), 'Format version. A newer version is refused with "made by a newer version of this page".'],
    ['2', c('handle'), '1 to 15 of A-Z a-z 0-9 _ (or an example name such as your_handle_goes_here, which X never issues). Case is kept: it is part of the signed text.'],
    ['3', c('address'), 'A Dogecoin address, main or test network (checksum checked).'],
    ['4', c('host'), 'Proof only. Empty for dogejs.com, otherwise the host[:port] the proof was signed on.'],
    ['5', c('nonce'), 'Proof only. 16 to 128 letters or digits from the sign-in challenge.'],
    ['6', c('issued'), 'Proof only. Signing time in ms since 1970, 13 digits, no leading zero, 2020 to 2100.'],
    ['7', c('expires'), 'Proof only. Empty, or seconds from issued to the challenge\'s expiry (1 to 86400).'],
    ['8', c('sig'), 'Proof only. The 65-byte message signature, base64url without padding, 87 characters, spare bits zero.'],
    ['9', c('post'), 'Proof only. Empty, or the id of the post on X that carries the proof (digits, no leading zero).'],
    ['last', c('check'), 'CRC-32 of everything before "~check", 8 lowercase hex digits.'],
])

ADVERSARIAL = table(['Attempt', 'What happens'], [
    ['Another key signs the same text', 'bad_signature: the signature recovers another address.'],
    ['Same signature, handle changed (even only its case)', 'bad_signature: the rebuilt text differs.'],
    ['A real proof for @example_owner_one replayed as @example_owner_two', 'bad_signature.'],
    ['Time, nonce, expiry or host changed in the link', 'bad_signature (or the CRC refuses the link first).'],
    ['A valid proof signed for another website', 'other_site: only dogejs.com (and the page\'s own host) are accepted.'],
    ['Mangled or non-canonical signature, extra characters', 'Refused when the link is read; checkProof never throws.'],
    ['Main network address with a test network proof (or the reverse)', 'Refused: the network is part of the signed text.'],
    ['A post link from another account, a look-alike host, user:password@, another port', 'parsePostUrl refuses it.'],
    ['The post id changed to another post', 'The signature still checks (the id is not signed), so the page shows the post and asks readers to check it is on that account.'],
])

HOW_API = (
    '<ol class="u-steps xk-flow">'
    '<li><span class="num" aria-hidden="true"></span><h3>Post-composer links</h3><p>Every "Post on X" button is an ordinary link to X\'s own composer, '
    '<code>https://x.com/intent/post?text=...&amp;url=...</code>. X opens with the text filled in; the person reads it and presses Post. '
    'Nothing posts for anyone, and composer links cannot attach images, so the pages say "attach the image".</p></li>'
    '<li><span class="num" aria-hidden="true"></span><h3>Static preview cards</h3><p>Each page has fixed <code>og:</code> and <code>twitter:card</code> '
    '(<code>summary_large_image</code>) tags with a 1200x630 image. When a link is posted, X\'s crawler reads those tags; '
    'the part after <code>#</code> is never sent to it, so every tip link shows the same card.</p></li>'
    '<li><span class="num" aria-hidden="true"></span><h3>Data in the URL fragment</h3><p>A tip link or a proof carries its data after <code>#</code>. '
    'Browsers do not send that part to the server: the page reads it with JavaScript and checks it. There is no database and no account.</p></li>'
    '</ol>'
    '<h3>Who sees what</h3><ul>'
    '<li><strong>The DogeJS server</strong> serves the same static files to everyone and never receives the fragment.</li>'
    '<li><strong>X</strong> sees what you post: your bio line and your posts are public text, including the link and its fragment.</li>'
    '<li><strong>Keys</strong> stay in your wallet. The proof page asks your wallet to sign a sentence; it never asks for or keeps a key or recovery phrase.</li>'
    '<li><strong>Images</strong> are drawn in your browser. A photo for the avatar ring is read locally and never uploaded.</li>'
    '<li><strong>The price</strong> comes from CoinGecko\'s public price endpoint, read directly by your browser, with no key.</li></ul>')

DRAW_ALGO = (
    '<ol><li><strong>Commit.</strong> The page makes a random 32-byte seed and shows only its fingerprint, SHA-256 of the seed\'s 64 hex characters. '
    'The host posts the fingerprint before entries close, so the seed is fixed before anyone knows the list.</li>'
    '<li><strong>Draw.</strong> Entries are cleaned (<code>@username</code> in lower case, or an address), de-duplicated and sorted, so the order they were pasted in does not matter. '
    'The list fingerprint is SHA-256 of the ids joined with "\\n". The key is SHA-256 of <code>seed + "\\n" + list fingerprint</code>. '
    'A stream of 32-bit numbers comes from SHA-256(key || counter), counter as 4 big-endian bytes, starting at 0. '
    'Position <code>i</code> takes <code>i + below(n - i)</code> (partial Fisher-Yates), where <code>below(n)</code> rejects numbers at or above '
    '<code>floor(2^32 / n) * n</code> to avoid modulo bias.</li>'
    '<li><strong>Reveal.</strong> The host posts the seed and a check link <code>/x/giveaway/#c~&lt;seed&gt;~&lt;count&gt;~&lt;first 16 of the list fingerprint&gt;</code>. '
    'Anyone pastes the same replies and gets the same winners; the page says if the list differs.</li></ol>'
    '<p>The host can still choose who is on the list. The draw shows the winners follow from a seed fixed in advance, and that the list was the one shown.</p>')

CANVAS = (
    '<p>All share images are drawn on a <code>&lt;canvas&gt;</code> in the browser by <code>src/canvas.ts</code> and the page scripts in <code>src/pages/</code> '
    '(browser only, not part of the package\'s exports). The steps are the same for every card:</p>'
    '<ol><li>Wait for the web fonts (<code>fontsReady</code>, at most 3.5 s), so the first image has the right letters.</li>'
    '<li>Load the site\'s own images (same origin, so the canvas can be exported).</li>'
    '<li>Measure and wrap text before drawing (<code>fitText</code>, <code>fitLine</code>, <code>ellipsize</code>): text never overflows; at the smallest size the last line ends with an ellipsis.</li>'
    '<li>Draw the X mark from the unmodified logo path (<code>drawX</code>, uniform scale only), QR codes with <code>qrcode-generator</code> (<code>drawQr</code>).</li>'
    '<li>Export a PNG with <code>toBlob</code> for Download, and <code>ClipboardItem</code> for Copy image where the browser supports it (the button is hidden otherwise).</li></ol>'
    + table(['Card', 'Size', 'Page'], [['Price card', '1600 x 900', '/x/price/'], ['Doge-speak meme (Classic, Shout, Cool)', '1600 x 900', '/x/wow/'],
                                      ['Profile header (Gold, Night, Cream; optional QR)', '1500 x 500', '/x/profile/'], ['Avatar with coin ring', '400 x 400', '/x/profile/'],
                                      ['Giveaway winners', '1600 x 900', '/x/giveaway/']]))


def page_hub():
    root = '../'
    shots = show([
        ph('x-t-proof', 'A tip page on a phone: the X account with a green Proof badge, amounts from 10 to 100 DOGE and a Tip 25 DOGE button.', 'Fans tip from any wallet'),
        br('x-card-price', 'A price card: A coffee is 80 DOGE. Much affordable.', 'A price card to post'),
        ph('x-proof-check', 'A proof check on a phone: a green check, Signed by this address, the X account and the Dogecoin address.', 'Anyone can check the proof'),
    ], root)
    sections = [
        ('d-how', 'How it works without an API', HOW_API),
        ('d-link', 'The link format', '<p>Tip links and proofs are text after <code>#</code>, fields joined with <code>~</code> (never in a handle, address, host or base64url):</p>'
         + code('1~<handle>~<address>~<check>                                               a tip link\n1~<handle>~<address>~<host>~<nonce>~<issued>~<expires>~<sig>~<post>~<check>   with a proof', 'Text', False)
         + LINK_FIELDS
         + '<h3>Worked example</h3><p>For <code>@your_handle_goes_here</code> and <code>DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L</code>: the body is '
         f'<code>1~your_handle_goes_here~DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L</code>, its CRC-32 is <code>{FRAG.split("~")[-1]}</code>, so the fragment is <code>{E(FRAG)}</code> '
         f'and the link is <code>https://dogejs.com/x/t/#{E(FRAG)}</code> (about {len("https://dogejs.com/x/t/#" + FRAG) // 5 * 5} characters, short enough for a bio).</p>'
         '<p>Every value has exactly one spelling, so a link cannot be "the same but different". Links over 600 characters, other characters, '
         'a wrong count of fields or a wrong check are refused as a whole; nothing from them is used. Some apps write <code>~</code> as <code>%7E</code>: that is the only escape undone.</p>'),
        ('d-proof', 'Proofs: format, checks and trust', '<p>A proof is a <a href="../signin/">Sign in with Doge</a> message whose statement is exactly '
         '<code>I am @handle on X. My Dogecoin address is D....</code>, signed by the address\'s key in the person\'s wallet. The signed text, for the test key in the example below:</p>'
         + code(read('proof.out').split('{')[0], 'Text', False)
         + '<h3>How a page checks it</h3><ol><li>Read the link strictly (CRC, field rules).</li><li>Refuse it unless its host is dogejs.com or the page\'s own host, and the address is a regular (P2PKH) address.</li>'
           '<li>Rebuild the exact text above from the fields: domain, address, statement, URI <code>https://&lt;host&gt;/x/proof/</code>, network, nonce, issued and expiry times.</li>'
           '<li>Verify the signature against the address with <code>verifySignIn</code> at the signing time (the expiry only limited the wallet request).</li>'
           '<li>Show the badge only when the signature checks and the link names the post that carries it.</li></ol>'
           '<h3>Trust model</h3><p>The signature can only be made with the address\'s key, and it ties the address to the words "I am @your_handle_goes_here on X". '
           'The post on that account shows the account agrees. X shows a post under <code>/&lt;any name&gt;/status/&lt;id&gt;</code>, so the pages tell readers to open the post and check it is on that account. '
           'A proof says who controlled the address and the account when it was signed; it says nothing about later.</p>'
           '<h3>Adversarial cases covered by the tests</h3>' + ADVERSARIAL),
        ('d-draw', 'The fair draw', DRAW_ALGO + '<h3>Re-run a draw with no DogeJS code</h3><p>Node\'s own <code>crypto</code> is enough. It gives the same winners as the page and as <code>draw()</code> in the example further down.</p>'
         + example('draw-independent.mjs', 'Independent re-run', 'The whole algorithm in 30 lines.')),
        ('d-canvas', 'The card renderer', CANVAS + example('header-canvas.html', 'Draw a header yourself', 'A minimal version of the header kit with the plain Canvas API: the X path, a title that shrinks to fit, a PNG.')),
        ('d-use', 'Use it, embed it', INSTALL + '<p>Link to the tools from your own site: they are plain links.</p>'
         + code('<!-- a tip button for your site: the same link as in your bio -->\n<a href="https://dogejs.com/x/t/#' + FRAG + '">Tip me in DOGE</a>\n\n<!-- open the tip-jar maker with your details filled in -->\n<a href="https://dogejs.com/x/tip/#' + FRAG + '">Make my tip link</a>', 'HTML')
         + '<p>The tip-jar maker reads a record after <code>#</code> and fills in the form (the proof page uses this to hand over a finished proof).</p>'),
        ('d-examples', 'Code examples', '<p>Each example runs in Node against the built package; the output under it is recorded from that run and checked by <code>npm run examples</code>.</p>'
         + example('tip-link.mjs', 'Build and read a tip-jar link', 'From a typed handle and an address to the link, the bio line and back.')
         + example('proof.mjs', 'Create and verify a proof with a test key', 'Signs the proof text with a throwaway test-network key, as a wallet would, then checks it and a tampered copy.')
         + example('draw.mjs', 'Reproduce a giveaway draw', 'Commit, paste replies, draw, make the check link, and verify it like a reader would.')
         + example('composer.mjs', 'Build a post-composer link', 'Text plus link, counted like X counts it; a post that would not fit is refused.')),
        ('d-ref', 'API reference', '<p>Every export of <code>@dogejs/xkit</code> 0.2.0, by source file.</p>' + ref(list(REF))),
        ('d-host', 'Self-hosting', SELFHOST),
        ('d-faq', 'FAQ', faq([
            ('Do I need an X developer account or API key?', 'No. The tools never call X. Posting goes through X\'s public composer links, and the person presses Post.'),
            ('Is anything stored on a server?', 'No. Links carry their data after <code>#</code>, images are made in the browser, and the pages are static files.'),
            ('Can someone make a tip link with my name?', 'Yes, anyone can type any name: that is why a plain link says <strong>Claimed</strong>. Only a proof, signed by the address and posted from your account, shows the green Proof badge.'),
            ('Does a proof move coins or cost a fee?', 'No. Signing a message moves nothing and costs nothing.'),
            ('Does the giveaway pay the winners?', 'No. It picks winners and, when the winners are addresses, writes a payout file for the DogeJS Wallet (Pay many) or the command line.'),
            ('Is this made by X?', 'No. Independent project. Not affiliated with X Corp.'),
        ])),
        ('d-links', 'Links', links([('Source: DogeJS-Dev/doge-on-x', REPO), ('Pages: DogeJS-Dev/website, site/x/', SITE_REPO), ('Sign in with Doge (the signing used by proofs)', '../signin/'),
                                    ('Pay button (used on tip pages)', '../pay/'), ('Tip jars without X', '../tip/'), ('Command line (payout files)', '../cli/')])),
    ]
    return shots, docs('hub', ('Doge on X for developers', 'How the tools work without an API, the link and proof formats, the fair draw, and the <code>@dogejs/xkit</code> package with runnable examples.'), sections, root)


def tool_page(key, shots, intro, how, use, ex, mods, faqs, extra_links):
    root = '../../'
    sections = [('d-how', 'How it works', how), ('d-use', 'Use it in your own code', INSTALL + use),
                ('d-examples', 'Code examples', '<p>Each example runs in Node against the built package; the output is recorded from that run and checked by <code>npm run examples</code>.</p>' + ''.join(example(*e) for e in ex)),
                ('d-ref', 'API reference', f'<p>The exports this page uses. The full list is on the <a href="../#d-ref">Doge on X developer page</a>.</p>' + ref(mods)),
                ('d-host', 'Self-hosting', SELFHOST),
                ('d-links', 'Links', links([('Source: DogeJS-Dev/doge-on-x', REPO), ('All X tools and the full reference', '../#docs')] + extra_links))]
    return show(shots, root), docs(key, intro, sections, root)


def page_tip():
    return tool_page('tip', [
        ph('x-tip-form', 'The tip-jar form on a phone: X username your_handle_goes_here and a Dogecoin address, both with green checks.', 'Type your username and address'),
        ph('x-tip-result', 'The result: a bio line to copy and a black Post on X button to pin a tip post.', 'Copy the bio, pin post'),
        ph('x-t-page', 'The tip page fans open: the X account, amounts 10 to 100 DOGE and a Tip 25 DOGE button.', 'What your fans will see'),
        ph('x-tip-compose', 'An illustration of a post box with the tip post and link filled in and a Post button.', 'X opens with the post'),
    ], ('The tip link for developers', 'The format of a tip link, how to build and read one in code, and how the tip page works.'),
        '<ol><li>The page checks the username (1 to 15 letters, digits, underscores) and the address (checksum, network).</li>'
        f'<li>It writes both into a link: <code>https://dogejs.com/x/t/#{E(FRAG)}</code>. The last field is a CRC-32 that catches cut links.</li>'
        '<li>The bio line is that link without https:// after "Tips in Dogecoin:". "Post on X" opens X\'s composer with a pinned-post text and the link.</li>'
        '<li>The tip page (<code>/x/t/</code>) reads the fragment in the browser, shows the account as <strong>Claimed</strong>, or with a green <strong>Proof</strong> badge when the link carries a checked proof and post, '
        'and embeds the <a href="../../pay/"><code>&lt;doge-pay&gt;</code></a> button for the chosen amount. Payments go straight from the fan\'s wallet to the address.</li></ol>'
        '<p>Nothing is stored anywhere: change the address by making a new link. The field rules are on the <a href="../#d-link">link format</a> section.</p>',
        '<p>Put a tip button on your own site with the same link as your bio:</p>'
        + code('<a href="https://dogejs.com/x/t/#' + FRAG + '">Tip me in DOGE</a>', 'HTML')
        + '<p>Or build links for many accounts in code (for a community page, say) with <code>tipLink</code>, and read links people paste with <code>decodeLink</code>.</p>',
        [('tip-link.mjs', 'Build and read a tip-jar link', 'From a typed handle and an address to the link, the bio line and back.'),
         ('inputs.mjs', 'Check what people type', 'The same checks as the form: handles typed many ways, addresses, and a pasted secret that must be cleared.'),
         ('composer.mjs', 'The pinned post', 'The "Post on X" link of step 2: text and link, counted like X counts it.')],
        ['codec', 'links', 'handle', 'address', 'intent'],
        [('Why does my tip page say Claimed?', 'Anyone can make a link with any name. Make a <a href="../proof/">proof</a> and add it under Advanced to get the green Proof badge.'),
         ('Is the link short enough for a bio?', 'Yes. The bio line is at most 95 characters, even with a 15-character username; an X bio holds 160. If a link ever arrives cut short, the CRC catches it and the tip page says the link looks cut short instead of showing anything.'),
         ('Can I use a test network address?', 'Yes, for trying it out: the page and the tip page label it Test network.'),
         ('Do you take a fee?', 'No. Tips go from the fan\'s wallet straight to your address.'),
         ('What if I change my address?', 'Make a new link and replace the old one in your bio. Old links keep pointing to the old address.')],
        [('Prove your address (the Proof badge)', '../proof/'), ('Pay button used on the tip page', '../../pay/')])


def page_proof():
    return tool_page('proof', [
        ph('x-proof-sign', 'Step 1 of the proof page on a phone: the X username and address, and a Sign with my wallet button.', 'Sign once with your wallet'),
        ph('x-proof-compose', 'An illustration of a post box with the proof post: @your_handle_goes_here owns the Dogecoin address..., with the proof link.', 'Post the proof from X'),
        ph('x-proof-check', 'The check view: a green check, Signed by this address, the X account, the address and the date.', 'Anyone checks it in browser'),
        ph('x-t-proof', 'The tip page with a green Proof badge next to the X account.', 'Green Proof badge on tips'),
    ], ('Proofs for developers', 'The signed message, how a proof is checked, the trust model and the cases it refuses.'),
        '<ol><li><strong>Sign.</strong> The page asks your wallet, through the <a href="../../signin/"><code>&lt;doge-signin&gt;</code></a> element, to sign a Sign in with Doge message whose statement is '
        '<code>I am @handle on X. My Dogecoin address is D....</code> (DogeJS Wallet pop-up, MyDoge, or any wallet that signs messages, pasted by hand).</li>'
        '<li><strong>Post.</strong> "Post your proof" opens X\'s composer with the proof link. You post it from that account.</li>'
        '<li><strong>Link the post.</strong> You paste the post\'s link; the page accepts only a status link of the same account and adds its id to the proof link.</li>'
        '<li><strong>Check.</strong> Anyone who opens the proof link gets the check view: the page rebuilds the text and verifies the signature in their browser.</li></ol>'
        '<p>The message, the check steps, the trust model and the adversarial cases are on the <a href="../#d-proof">developer page</a>; the signed text looks like this:</p>'
        + code(read('proof.out').split('{')[0], 'Text', False)
        + '<h3>Trust model</h3><p>The signature ties the address to the words "I am @your_handle_goes_here on X"; the post on that account shows the account agrees. '
          'X shows a post under any name in its URL, so the check view links the post and asks readers to confirm it is on that account.</p>' + ADVERSARIAL,
        '<p>Check proof links in your own app or bot with <code>decodeLink</code> and <code>checkProof</code>, or without xkit with <code>@dogejs/signin</code> alone (third example).</p>',
        [('proof.mjs', 'Create and verify a proof with a test key', 'Signs the proof text with a throwaway test-network key, as a wallet would, then checks it and a tampered copy.'),
         ('post-url.mjs', 'Accept only the right post link', 'The post must be a status link of the same account; look-alike hosts are refused.'),
         ('proof-verify-raw.mjs', 'Verify a proof link with @dogejs/signin only', 'Rebuilds the message from the link fields and calls verifySignIn directly. Pass any proof link as the first argument.')],
        ['proof', 'codec', 'handle'],
        [('Does signing cost anything or move coins?', 'No. A signature moves nothing and has no fee.'),
         ('Which wallets work?', 'The DogeJS Wallet pop-up, MyDoge, or any wallet that signs messages: choose "Use another wallet" and paste its signature. The address must be a regular one starting with D (n on the test network).'),
         ('Why is the post id not signed?', 'The post is made after signing, with the signed link in it. The page shows the post so readers can check it is on the account.'),
         ('Can a proof expire?', 'No. It records what was signed at that time; the expiry only limited how long the wallet request was valid.'),
         ('Can I verify proofs on my server?', 'Yes. The checks are plain functions; run them in Node with the examples on this page.')],
        [('Sign in with Doge', '../../signin/'), ('The X tip jar', '../tip/')])


def page_price():
    return tool_page('price', [
        ph('x-price-form', 'The price page on a phone: A coffee, $4.50 typed in, preset buttons, and the card below.', 'Type a thing and price'),
        br('x-card-price', 'The share card: A coffee is 80 DOGE. Much affordable. With the rate and time small at the bottom.', 'The card at live rate'),
        ph('x-price-compose', 'An illustration of a post box with the price text and the card attached.', 'Attach it to your post'),
    ], ('Price cards for developers', 'How prices are read and converted with integers only, where the rate comes from, and how the card is drawn.'),
        '<ol><li><code>parsePriceText</code> reads the item and the price, in $, C$, A$, €, £ or a currency code, with 1,234.56 or 1.234,56 and k, million or billion.</li>'
        '<li>The rate is read from CoinGecko\'s public price endpoint by your browser, with no key, when the page opens. Under Advanced you can type your own rate. When it cannot be read, the page says so and you can type a rate under Advanced; a card made at your own rate says so.</li>'
        '<li>All money is integers: cents in, koinu out (1 DOGE = 100,000,000 koinu), rate as fiat per DOGE x 1e8, rounded half up. No floating point.</li>'
        '<li>The 1600x900 card is drawn on a canvas in the browser with the rate and time written small at the bottom; Download, Copy image, then Post on X and attach it.</li></ol>'
        + '<p>How the card renderer works: <a href="../#d-canvas">card renderer</a>.</p>',
        '<p>Use the same maths for a price tag on your own site, a bot reply, or a menu board.</p>',
        [('price.mjs', 'Price things in DOGE', 'Three prices at one rate, with the card\'s headline and tagline.'),
         ('price-formats.mjs', 'Prices written many ways', 'What the parser understands, in minor units, and what one cent is in koinu.'),
         ('price-post.mjs', 'The Post on X link', 'The text the page prefills, and the composer link. The person attaches the downloaded card.')],
        ['price', 'intent', 'links'],
        [('Where does the price come from?', 'CoinGecko\'s public price endpoint, read by your browser. The card shows the rate and the time it was read.'),
         ('What if the live price cannot be read?', 'The page says so. Type a rate under Advanced and the card shows it as your rate. Try again later for the live one.'),
         ('Which currencies work?', 'US, Canadian and Australian dollars, euros and pounds.'),
         ('Why integers?', 'So that 4.50 at 0.1825 always gives the same DOGE in every browser, with no rounding surprises.')],
        [('Doge-speak maker', '../wow/'), ('Shop mode (prices at the counter)', '../../shop/')])


def page_wow():
    return tool_page('wow', [
        ph('x-wow-lines', 'The doge-speak page on a phone: a sentence typed in and five doge-speak lines to pick from.', 'Pick your favourite doge line'),
        br('x-card-wow', 'A meme image: doge in the middle with the words so launched, much shop, such first, much happy around it.', 'Or make a meme image'),
        ph('x-wow-compose', 'An illustration of a post box with a doge-speak line and the meme attached.', 'Post it in one tap'),
    ], ('Doge-speak for developers', 'How the lines are made, why they are deterministic, and the word filter in front of them.'),
        '<ol><li>The sentence (at most 200 characters) is checked by the word filter first: input with a blocked word is refused as a whole, with one friendly sentence.</li>'
        '<li>Links, @mentions and hashtag signs are removed, then common words (the, is, today...) are dropped. What is left is classified as noun, verb or adjective.</li>'
        '<li>Each line picks 2 to 4 of your words with a modifier that fits the word (such, much, very, so, many) and ends some lines with a closer such as wow, amaze or excite. The choices come from a small seeded generator over the words, so the same sentence and the same Shuffle round always give the same lines.</li>'
        '<li>Nothing is ever inserted but your own words and the fixed vocabulary: no names, no mentions, no links.</li></ol>',
        '<p>Use <code>dogeSpeak</code> in a bot or a chat command; it is pure and fast.</p>',
        [('speak.mjs', 'Plain words in, doge-speak out', 'Two rounds of three lines; the same round gives the same lines; mentions and links dropped.'),
         ('speak-safety.mjs', 'The word filter', 'Ordinary words pass, unfriendly input is refused as a whole.'),
         ('wow-post.mjs', 'Post a line', 'The composer link of the page, and how a long text is cut to fit with its link.')],
        ['speak', 'safety', 'intent'],
        [('Why do I get the same lines every time?', 'They are deterministic on purpose: press Shuffle for the next round.'),
         ('Can it insert someone\'s name?', 'No. Mentions are removed and only your words plus a fixed vocabulary are used.'),
         ('Why was my sentence refused?', 'A word in it is on the filter list (also when disguised). Try different words.'),
         ('Does it work in other languages?', 'Letters of any language are kept, but the word classes and stop words are English, so English works best.')],
        [('Price it in DOGE', '../price/'), ('Header and avatar', '../profile/')])


def page_profile():
    return tool_page('profile', [
        br('x-card-header', 'A Night header: Dogecoin accepted here with the coin, @your_handle_goes_here and a QR code to the tip page.', 'A header for your profile', (1200, 400)),
        ph('x-profile-avatar', 'The avatar section on a phone: a round photo with a gold Dogecoin ring and a Download avatar button.', 'Your photo with coin ring'),
        ph('x-profile-compose', 'An illustration of a post box with the new-header text and the header attached.', 'Show the new look off'),
    ], ('The header kit for developers', 'What the images are, how they are drawn in the browser, and what the QR code holds.'),
        '<ol><li>The header is 1500x500 (X\'s header size), in Gold, Night or Cream, with "Dogecoin accepted here" or "Tips in DOGE welcome" and your @handle.</li>'
        '<li>With an address, a QR code to your tip page is drawn on the right; it holds the same link as your bio (<code>tipLink</code>).</li>'
        '<li>The avatar is 400x400: your photo, cropped to a circle, with a Dogecoin ring. The photo is read with a local file input and drawn on a canvas; it is never uploaded.</li>'
        '<li>Download gives PNG files; "Show it off on X" opens the composer with a short text and the tip link.</li></ol>'
        '<p>How the card renderer works: <a href="../#d-canvas">card renderer</a>.</p>',
        '<p>The drawing code is browser-only and lives in <code>src/pages/profile.ts</code> and <code>src/canvas.ts</code>; the links and texts it uses are in the package.</p>',
        [('profile-links.mjs', 'What the QR code and the post hold', 'The tip link inside the QR code, the bio line, the profile link and the composer link.'),
         ('header-canvas.html', 'Draw a header yourself', 'A minimal header with the plain Canvas API, run in Chrome: the X path, a title that shrinks to fit, a PNG.'),
         ('inputs.mjs', 'Check the username and address', 'The same checks the form uses before the QR code is drawn.')],
        ['links', 'handle', 'address'],
        [('Is my photo uploaded?', 'No. It is read and drawn in your browser; nothing leaves your device.'),
         ('What size should I upload to X?', 'The header is 1500x500 and the avatar 400x400, the sizes X asks for.'),
         ('Where does the QR code lead?', 'To your tip page, the same link as your bio. Without an address there is no QR code.'),
         ('Can I change the words?', 'Two texts are offered so the header always fits and reads well.')],
        [('The X tip jar', '../tip/'), ('Price it in DOGE', '../price/')])


def page_giveaway():
    return tool_page('giveaway', [
        ph('x-giveaway-list', 'The giveaway page on a phone: the draw locked with its fingerprint, a Post the lock on X button and the pasted entries.', 'Lock, paste replies, then draw'),
        br('x-card-giveaway', 'The winners image: Giveaway winners with three names and a cheering doge.', 'A winners image to post'),
        ph('x-giveaway-compose', 'An illustration of a post box with the winners, the seed fingerprint and the check link.', 'Post winners with check link'),
    ], ('The fair draw for developers', 'Commit, draw and reveal, the exact algorithm, and how to re-run a draw with or without DogeJS code.'),
        DRAW_ALGO + '<p>The check link holds the seed, the number of winners and the first 16 hex characters of the list fingerprint: '
        '<code>https://dogejs.com/x/giveaway/#c~&lt;64 hex&gt;~&lt;count&gt;~&lt;16 hex&gt;</code>. The list is not in the link (it can be long); the checker pastes it.</p>',
        '<p>Run draws from a bot or a script with <code>parseEntries</code>, <code>commitment</code> and <code>draw</code>; let anyone check them with <code>verifyDraw</code> or the independent script below.</p>',
        [('draw.mjs', 'Reproduce a giveaway draw', 'Commit, paste replies, draw, make the check link, and verify it like a reader would.'),
         ('draw-independent.mjs', 'Re-run a draw with no DogeJS code', 'The whole algorithm with Node\'s own crypto: the same winners as above.'),
         ('payout.mjs', 'A payout file for the winners', 'When winners are addresses: a CSV for the DogeJS Wallet\'s Pay many or the command line. The page itself pays nothing.')],
        ['draw', 'csv', 'links'],
        [('Can the host cheat?', 'The host cannot pick a seed after seeing the list, because its fingerprint was posted first. The host does choose who is on the list, so post the list or say where it came from.'),
         ('Does the order I paste the replies in matter?', 'No. Entries are cleaned and sorted before the draw.'),
         ('What if someone replies twice?', 'Duplicates count once; the page says how many it removed.'),
         ('Does it send the prizes?', 'No. It writes a payout file when the winners are addresses; you pay with your wallet.'),
         ('How many entries and winners?', 'Up to 10,000 entries and 100 winners.')],
        [('Command line (pays a CSV)', '../../cli/'), ('Wallet (Pay many)', '../../wallet/')])


# ---------------------------------------------------------------- write
def put(path, marker, block, anchor_before):
    s = open(path).read()
    start, end = f'<!-- xk:{marker} -->', f'<!-- /xk:{marker} -->'
    wrapped = f'{start}\n{block}\n{end}\n'
    if start in s:
        s = re.sub(re.escape(start) + r'.*?' + re.escape(end) + r'\n', lambda m: wrapped, s, flags=re.S)
    else:
        i = s.index(anchor_before)
        s = s[:i] + wrapped + s[i:]
    open(path, 'w').write(s)


PAGER = '  <div class="u-wrap"><div class="u-pager xk-pager">'
for key, fn in [('', page_hub), ('tip', page_tip), ('proof', page_proof), ('price', page_price), ('wow', page_wow), ('profile', page_profile), ('giveaway', page_giveaway)]:
    path = os.path.join(SITE, 'x', key, 'index.html') if key else os.path.join(SITE, 'x', 'index.html')
    shots, doc = fn()
    if key:
        # round Z: the product pages hold the pictures and the FAQ now; only the docs are generated here
        put(path, 'docs', doc, PAGER)
    else:
        put(path, 'show', shots, '<section class="u-sec" id="tools"')
        put(path, 'docs', doc, '</main>')
    print('wrote', path)
