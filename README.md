<p align="center"><img src="docs/logo.png" alt="DogeJS" width="220"></p>

# Doge on X

Dogecoin tools for X (x.com) with no X API, no account and no server: an X tip jar, a signed address proof, price cards, doge-speak, a header kit and a fair giveaway draw.

[Live demo](https://dogejs.com/x/) · [Documentation](docs/REFERENCE.md) · [All DogeJS projects](https://github.com/DogeJS-Dev)

<p align="center"><img src="docs/hero.jpg" alt="The Doge on X page: the six tools, with the X mark behind the title" width="900"></p>

## What it does

Six small tools. Each one ends with a Post on X button or a download, and none of them needs an X account to be linked, an API key or a server.

- **X tip jar.** Give your @handle and your Dogecoin address, and get a one-line bio text with a link to your own tip page (a chosen amount, a Tip in DOGE button, your full address).
- **Proof.** Sign "I am @handle on X. My Dogecoin address is D..." with your wallet, post it, and get a proof link. Your tip page then shows a green Proof badge instead of a plain "Claimed" label.
- **Price it in DOGE.** Type "A coffee, $4.50" and get a share image at the live rate, with the rate and time written on it.
- **Doge-speak.** Turn a sentence into five deterministic lines of doge-speak, pick one, and post it, optionally as a meme image.
- **Header and avatar.** Make a 1500x500 profile header ("Tips in DOGE welcome", optional QR code to your tip page) and a 400x400 photo with a coin ring.
- **Giveaway.** Lock a seed, paste the entries, draw the winners fairly, reveal the seed and post a check link so anyone can redo the draw. It pays nothing by itself; it can export a payout CSV.

## Try it

Open the live pages: <https://dogejs.com/x/>. The quickest start is the tip jar: <https://dogejs.com/x/tip/>.

To host your own copies, build the page scripts and serve them with their HTML and CSS (the pages are in the [website](https://github.com/DogeJS-Dev/website) repository, under `site/x/`):

```sh
npm install && npm run build   # writes dist/x-tip.js, x-t.js, x-proof.js, x-price.js, x-wow.js, x-profile.js and x-giveaway.js
```

## Screenshots

<p align="center"><img src="docs/xkit-tip.png" alt="A tip page with the green Proof badge: preset amounts, a Tip in DOGE button and the full address." width="720"></p>
<p align="center"><em>A tip page with the green Proof badge: preset amounts, a Tip in DOGE button and the full address.</em></p>

<p align="center"><img src="docs/xkit-price.jpg" alt="A price card: &quot;A coffee is 79 DOGE&quot;, made at the live rate and ready to post." width="720"></p>
<p align="center"><em>A price card: "A coffee is 79 DOGE", made at the live rate and ready to post.</em></p>

<p align="center"><img src="docs/xkit-header.png" alt="A header for the profile, with a QR code that opens the tip page." width="720"></p>
<p align="center"><em>A header for the profile, with a QR code that opens the tip page.</em></p>

<p align="center"><img src="docs/xkit-giveaway.jpg" alt="The giveaway winners card: a fair draw from 12 entries, with the seed fingerprint and a check link." width="720"></p>
<p align="center"><em>The giveaway winners card: a fair draw from 12 entries, with the seed fingerprint and a check link.</em></p>

## How it works without an API

The tools never talk to X. A "Post on X" button is an ordinary link to X's own post composer (`x.com/intent/post`) with the text already filled in, so you press the final button yourself. The price cards, headers and winner images are drawn in your browser and shown as a static preview; you attach the image to your post.

A tip link carries everything it needs after the `#`, as plain versioned text: `1~handle~address~check`, or with a proof `1~handle~address~host~nonce~issued~expires~signature~post~check`. A malformed or altered link is refused, not half-read.

The proof trust model, in two sentences: the signature can only be made with the address's key, and any browser checks it against the address and the words "I am @name on X". The post on that account shows the account agrees, and the pages tell readers to check that the post is really on that account, because X shows a post under any name in its address.

The package reference, with the link format and the file layout, is in [docs/REFERENCE.md](docs/REFERENCE.md). A plan for a later browser extension is in [docs/EXTENSION-PLAN.md](docs/EXTENSION-PLAN.md); it is not built.

## Works with

- Built on [core](https://github.com/DogeJS-Dev/core) (addresses, keys, message verification) and [sign-in](https://github.com/DogeJS-Dev/sign-in) (the signing button and the proof check).
- Tip pages embed the `<doge-pay>` button from [pay-button](https://github.com/DogeJS-Dev/pay-button).
- A giveaway's payout CSV (`address,amount,label`) can be read by [wallet](https://github.com/DogeJS-Dev/wallet) (Pay many) and by the [cli](https://github.com/DogeJS-Dev/cli).
- Same family as [payment-links](https://github.com/DogeJS-Dev/payment-links), the tip jars that do not need X.

## Status

Version 0.3.1. It is not published to npm yet. It has had no external security review. It is tested with 49 unit tests (the link format and its malformed cases, proof checks including replayed and altered signatures, the post-link checks, the word filter, the giveaway draw and its uniformity, price maths) and in a headless browser on the demo pages.

Not verified: how X itself behaves. Whether post-composer links open the X app or the browser on phones, whether the `#...` part of a link survives X's own link shortening and bio auto-linking, how long X counts the bio line to be, and how X's crawler renders the link preview cards have not been checked against X. A proof signed by a real wallet (the DogeJS Wallet pop-up, MyDoge) and a real payment through a tip page have not been tried end to end; only the demo wallet and unit-test keys were used. The image copy button is untested outside Chrome. A proof only shows that the owner of an address posted a text from an account, and X shows any post under any name in its address, so check that the post is on that account.

Independent project. Not affiliated with X Corp.

## Contributing

Bug reports, ideas and pull requests are welcome. Read the [contributing guide](https://github.com/DogeJS-Dev/.github/blob/main/CONTRIBUTING.md) first: small, tested, explained.

```sh
npm install
npm run build
npm run typecheck
npm test
```

Report a security problem privately to hello@dogejs.com, never in a public issue. See [SECURITY.md](SECURITY.md).

The maintainers keep one combined development workspace for all DogeJS projects and publish each project from it as a repository of its own. An accepted pull request is applied there and appears here with the next release.

## Licence

MIT, see [LICENSE](LICENSE). Bundled third-party code, where there is any, is listed in [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
