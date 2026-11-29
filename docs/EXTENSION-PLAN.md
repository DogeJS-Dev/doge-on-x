# Doge on X browser extension: design note (no code yet)

Status: plan only. Nothing here is built or published. It describes what a small Manifest V3 Chrome extension
would do with the links this kit already makes, and what it must never do.

## What it does, in one sentence

On an x.com profile whose bio or website field contains a DogeJS tip link (`https://dogejs.com/x/t/#1~...`),
it shows a **Tip in DOGE** button next to Follow; one click opens the tip page (amount chips, the DogeJS Wallet
pop-up or any wallet via QR), and a green **Proof** mark appears only when the link carries a proof that checks out.

## How it works

1. **Find the link.** A content script on `https://x.com/*` reads only the visible profile header (bio text and the
   website field) of the profile being viewed. It looks for `dogejs.com/x/t/#` or `dogejs.com/x/proof/#` links.
   X wraps links in t.co, but shows the original URL text (and puts it in the link's `title`/text): the script uses
   that text, never follows t.co. Bios truncate long URLs with "...", so the bio form of the link is the short one
   (`1~handle~address~check`, about 85 characters), which this kit already makes for exactly that reason.
2. **Check it locally.** `decodeRecord()` (strict codec, CRC) and, when present, `checkProof()` from this package,
   bundled into the extension. The handle in the link must equal the profile being viewed (case-insensitive);
   otherwise no button is shown (someone else's tip link in a bio is not that person's tip jar).
3. **Show the button.** A small shadow-DOM button inserted next to Follow, in our own styles, clearly ours (coin
   icon, "Tip in DOGE"). No X styling is copied and nothing on the page is changed beyond adding the button.
4. **Pay.** Click opens `https://dogejs.com/x/t/#<record>` in a new tab (simplest, works with every wallet), or, in a
   later version, opens the DogeJS Wallet pop-up directly with a pay request (`docs` of wallet: the same
   `dogejs-wallet:ready` / request / result protocol the pay button uses). The extension never holds keys.
5. **Proof mark.** Shown only when `hasProofBadge()` is true for the link AND the profile being viewed is the handle in
   the record. The extension can do one thing the web page cannot: it is *on* the profile, so it knows the account,
   and can also check that the proof post id belongs to that profile's timeline only if X shows it on the page.
   It does not fetch anything from X to do so.

## Permissions (kept minimal)

- `content_scripts` matches: `https://x.com/*` only (add `https://twitter.com/*` only if X still serves it).
- No `tabs`, no `history`, no `cookies`, no `webRequest`, no `storage` in v1 (nothing to remember), no host
  permission for any other site, no remote code (MV3 forbids it anyway), no analytics.
- `optional_host_permissions`: none. The tip page opens as a normal link.

## How it reuses this kit

- `src/codec.ts`, `src/proof.ts`, `src/handle.ts` as-is (pure, DOM-free, tested with adversarial cases).
- The verification bundle is about 100 KB minified today (secp256k1 recovery); fine for an extension.
- The same CSS tokens as the site for the button, kept in shadow DOM so X's styles and ours never mix.

## Review and publishing steps

1. Build with esbuild into `doge-on-x-extension/dist/` (manifest, content script, icons). Reproducible build;
   publish the source and the hash of the zip.
2. Tests: unit tests (shared with this package) plus a fixture test that runs the content script against saved,
   anonymised profile HTML (several layouts: desktop, narrow, dark mode, RTL), so X layout changes show up fast.
3. Privacy policy page on dogejs.com: the extension reads the profile header on x.com in the browser, sends nothing
   anywhere, stores nothing.
4. Chrome Web Store: developer account, single-purpose description ("adds a Tip in DOGE button on X profiles that
   have a DogeJS tip link"), justification for the one host permission, screenshots, the privacy policy. Expect a
   manual review because it runs on a major site.
5. Listing text and icon must not use the X logo as the extension's icon or imply any link with X Corp:
   "Independent project. Not affiliated with X Corp." in the description.
6. Firefox (same MV3 code with small manifest differences) and Safari (Xcode wrapper) later.

## Risks

- **X changes its markup.** Selectors break often. Mitigation: find the Follow button and bio by role/text heuristics,
  fail closed (no button) rather than in the wrong place, fixture tests, quick update path.
- **X terms and store policy.** Adding UI to a third-party site is common for extensions, but X may object, and stores
  can reject or pull listings. Keep it single-purpose, small and transparent; no automation of any X action.
- **Impersonation.** Anyone can put any tip link in their own bio; the handle check (link handle = profile viewed)
  stops showing someone else's jar on a profile. Scammers can still put their own address in their own bio: that is
  their jar. The Proof mark only means "this account posted a signed proof for this address".
- **Look-alike links.** Only exact `https://dogejs.com/x/t/#` and `/x/proof/#` prefixes are recognised; Unicode
  look-alike domains are rejected by comparing the parsed `URL.hostname`.
- **Phishing via the button.** The button only ever opens dogejs.com pages; it never asks for keys or recovery words.
- **Privacy.** No network requests from the content script at all in v1.
