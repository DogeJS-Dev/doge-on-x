# Changelog

## Unreleased

- Pages: each tool now has a product page (`/x/<tool>/`) and the tool itself at `/x/<tool>/app/`; old links with `#1~...`, `#c~...` or `#tool` are forwarded by `x-fwd.js`. The pages find the site root from `/x/<tool>/app/`. The "Try the demo" controls and their code are gone from all tools; the price card no longer falls back to a fixed demo rate.

## 0.2.0 (2026-11-28)

- New: `decodeLink(link)` reads a whole tip or proof link (or just the part after `#`); the tip-jar page uses it for pasted proof links.
- New: `verifyDraw({ seed, entries, count, commit?, listPrefix? })` re-runs a giveaway draw like a checker and compares the seed and list fingerprints; never throws. The giveaway page's "Check a draw" uses it, and a seed that does not match the posted fingerprint is now shown as a problem (it was shown as fine before, with the words saying it did not match).
- New: `examples/` with runnable examples and their recorded output; `npm run examples` checks that they still print the same. The documentation on dogejs.com/x/ shows these files.
- Pages: the X logo is shown solid and uncropped with the Doge gear coin (the hub, the home page band, every tool page head and the tip page); new link-preview images; screenshots and a "For developers" section on every page (`tools/site-docs.py` writes them from `examples/`).
- 3 new tests (52 in all).


## 0.1.0 (2026-11-28)

First version: tip links, proofs, price images, doge-speak, profile images, fair giveaway draw; pages under /x/.
