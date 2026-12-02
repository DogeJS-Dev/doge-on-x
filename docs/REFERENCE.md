# @dogejs/xkit

> The full reference. The short overview, screenshots and status are in the [README](../README.md).

Dogecoin tools for X (x.com), with no X API, no account and no server. The pages live at
[dogejs.com/x/](https://dogejs.com/x/): an X tip jar, a signed address proof, "Price it in DOGE" share images,
a doge-speak post maker, a header and avatar kit, and a fair giveaway draw.

Independent project. Not affiliated with X Corp.

## What is in here

| File | What it does |
| --- | --- |
| `src/codec.ts` | The link fragment: `1~handle~address~check`, or with a proof `1~handle~address~host~nonce~issued~expires~sig~post~check`. Strict, versioned, text only, CRC-32 against cut links. |
| `src/proof.ts` | The proof: a Sign in with Doge challenge whose statement is `I am @handle on X. My Dogecoin address is D....`, checked with `verifySignIn` at the signing time. |
| `src/handle.ts` | X usernames and post links (`x.com/<handle>/status/<id>`, handle must match). |
| `src/intent.ts` | Post composer links (`x.com/intent/post`), X's way of counting characters. |
| `src/links.ts` | Our page links and the texts we pre-fill (all well under 280 with the link). |
| `src/speak.ts`, `src/safety.ts` | Deterministic doge-speak and the word filter. |
| `src/price.ts` | Price parsing and fiat to DOGE in integers (koinu). |
| `src/draw.ts`, `src/csv.ts` | Commit and reveal giveaway draw; payout CSV for Pay many and the command line. |
| `src/canvas.ts`, `src/pages/*` | Browser only: the image kit and one script per page. |
| `examples/*.mjs` | Runnable examples, each with its recorded output (`*.out`); `examples/header-canvas.html` runs in a browser. |

## New in 0.6.0

Each tool opens in Simple (one question per screen) with a switch to Advanced (everything on one page). No format changed.

## New in 0.5.0

The tool pages use the site's maker form system (`fx-` classes in `apps.css`, `/forms.js`): fields with icons, Paste and Scan in address fields, a tick and the short address once accepted, one big main button (a sticky bar on phones) and "More options" with a count. No format changed.

## New in 0.4.0

Example usernames for docs and pictures: 16 to 30 characters starting with `your_` or `example_` (like `your_handle_goes_here`). X never issues a name longer than 15 characters, so these cannot belong to anyone; the checks accept them (`isHandle`, `isExampleHandle`) and still refuse every other name over 15 characters.

## New in 0.3.0

Helpers: `cleanHandleInput`, `handleFeedback`, `postMeter`, `tippedPost`, `dogeSpeak(text, round, count, tone)`, `pushRecent`/`readRecent`, crop helpers (`sourceRect`, `drag`, `HEADER`, `parseColor`, `inkOn`); `parseEntries` also returns `blanks` and `invalidCount`. The tool pages got a progress line, saved state on the device (tip jar details, proof steps, saved giveaway draws, price look), a Verify mode for draws, and more. No link, proof or draw format changed. See CHANGELOG.md.

## Build and test

```sh
npm test        # vitest
npm run typecheck
npm run build   # dist/x-<page>.js, copied to site/x/
npm run examples -w @dogejs/xkit  # runs examples/*.mjs against dist/ and compares with examples/*.out
```

Full documentation, with the link and proof formats, the draw algorithm and a reference of every export:
[dogejs.com/x/#docs](https://dogejs.com/x/#docs). Each tool page has its own section too.

```js
import { tipLink, decodeLink, addressNetwork } from '@dogejs/xkit';

const address = 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L';
const link = tipLink({ handle: 'your_handle_goes_here', address, network: addressNetwork(address) });
// https://dogejs.com/x/t/#1~your_handle_goes_here~DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L~2805dca7
decodeLink(link); // { ok: true, record: { handle: 'your_handle_goes_here', address, network: 'mainnet' } }
```

Dependencies (already in the repository): `@dogejs/core`, `@dogejs/signin` (verify entry), `@noble/hashes`,
`qrcode-generator`. Shared code from `shared/` (rate, dom). `tools/og-card.html` + `tools/og-cards.py` render the
1200x630 link-preview images (the X logo with the Doge gear coin); `tools/site-docs.py` writes the screenshot strip and
the developer section of the pages from `examples/`.

## Trust model in two sentences

The signature can only be made with the address's key, and anyone's browser checks it against the address and the
words "I am @your_handle_goes_here on X". The post on that account shows the account agrees; the pages tell people to check that the
post is really on that account, because X shows a post under any name in the URL.

See `docs/EXTENSION-PLAN.md` for the future browser extension.
