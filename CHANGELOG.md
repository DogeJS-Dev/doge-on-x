# Changelog

## 0.6.0 (2026-12-01)

### Changed
- The six tool pages have Simple | Advanced (from `/forms.js`): Simple asks one question per screen with Doge and a
  green progress bar (tip 2 steps, proof 3, price 1, wow 2, profile 3, giveaway 3); Advanced shows every setting on
  the page (the "More options" sections inline). Giveaway check links and proof check links open as before.
- Doge-speak lines: each list item has `role="none"` inside the radio group (an axe "listitem" finding).
- No format changed; the bundles other than `x-wow.js` are byte-identical.

## 0.5.0 (2026-12-01)

### Changed
- The six tool pages use the shared maker form system (`fx-` classes in `apps.css`, `/forms.js`): fields with icons,
  "@" inside the username field, Paste and Scan in address fields, a tick and the short address when accepted, the
  main button as one big button (a sticky bar on phones), "More options" (was "Advanced") with a count, the result
  boxes with the copy button joined to the output.
- An unfinished or wrong address now carries `u-bad` on its message line (the words are the same); the form kit shows
  it calmly while typing and in red after the field is left.

### Unchanged
- Link, proof and draw formats; saved draws and proofs.

## 0.4.0 (2026-12-01)

### Added
- Example usernames: names of 16 to 30 characters that start with `your_` or `example_` (like `your_handle_goes_here`, `example_winner_one`) are accepted by every check (`isHandle`, `parseHandle`, links, proofs, post links, giveaway lists, follow links). X never issues a name longer than 15 characters, so these can never point at a real account. New exports: `isHandle`, `isExampleHandle`, `EXAMPLE_HANDLE_RE`, `EXAMPLE_HANDLE`.

### Changed
- Real input is checked exactly as before (1 to 15 letters, digits or "_"); any other name over 15 characters is still refused with "X usernames have at most 15 characters".
- Docs, examples, README, placeholders and screenshots use example names only (no more `dogejs_demo`, `@alice`, `@shibe_one` and the like). The empty-field hint no longer names an account: "Type your X username, the name after @ on your profile."
- Giveaway hint: "One X username (with @) or Dogecoin address per line."
- Link, proof and draw formats are unchanged; old links still open.

## 0.3.1 (2026-11-30)

- Depends on the fixed sign-in 0.7.1 build.

## 0.3.0 (2026-11-30)

- New (pure, tested): `cleanHandleInput` and `handleFeedback` (spaces, "@", profile links and invisible characters are cleaned; long names and bad characters get specific hints); `parsePostUrl` gives specific reasons (profile link, t.co, /i/status, hashtag, other account) and finds the link inside pasted text; `postMeter` (X's 280 count with links as 23); `tippedPost`; `dogeSpeak(..., tone)` with `Tone` 0 mild, 1 classic (unchanged output), 2 very doge; `parseEntries` also reports `blanks` and `invalidCount`; `pushRecent`/`readRecent` (recent lists kept in the browser); crop helpers (`sourceRect`, `drag`, `HEADER`, `parseColor`, `inkOn`); price text understands "euros", "dollars", "bucks", "quid" and a few more presets.
- Tip jar: numbered progress, details kept on the device, Edit, a miniature of the hosted page, QR download, bio length hint.
- Hosted tip page: skeleton at first paint, tap the badge to learn what Claimed or Proof means, a calm page for a bad link, a thank-you card with "Post that you tipped", copy address.
- Proof: progress and a "do this now" line, state kept on the device (a refresh or coming back from X resumes), specific messages for the post link, a clearer check view (what was checked, what you check yourself, copyable link), "Add this proof to my tip jar".
- Price: colour looks and a big-number layout, a read-back line, rate line with "Use my own rate", post length. Doge-speak: tone slider, Undo for shuffles, 280 meter, Poster layout. Header and avatar: guide for the area X covers, your own colour, your own words, drag and zoom for the photo, sizes on the buttons. Giveaway: Run or Verify a draw, entrant count and notes, optional prize per winner and total, saved draws on this device, verify against the announced winners.
- Links, proofs and check links made by 0.1 and 0.2 open and verify the same (no format changed). 63 tests (was 52).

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
