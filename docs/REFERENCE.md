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

## Build and test

```sh
npm test        # vitest
npm run typecheck
npm run build   # dist/x-<page>.js, copied to site/x/
```

Dependencies (already in the repository): `@dogejs/core`, `@dogejs/signin` (verify entry), `@noble/hashes`,
`qrcode-generator`. Shared code from `shared/` (rate, dom). `tools/og-card.html` + `tools/og-cards.py` render the
1200x630 link-preview images from the site's own art.

## Trust model in two sentences

The signature can only be made with the address's key, and anyone's browser checks it against the address and the
words "I am @name on X". The post on that account shows the account agrees; the pages tell people to check that the
post is really on that account, because X shows a post under any name in the URL.

See `docs/EXTENSION-PLAN.md` for the future browser extension.
