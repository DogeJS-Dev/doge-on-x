// Reproduce a giveaway draw: commit, draw, reveal, check.
import { commitment, draw, encodeCheck, parseEntries, verifyDraw } from '@dogejs/xkit';

const seed = '7f3a9c51e2d84b06a1f0c3e5d7b9a2c4e6f8091b3d5f7a9c0e2b4d6f8a1c3e5d'; // newSeed() makes a random one
console.log('post first:', commitment(seed));      // the fingerprint, posted before entries close

const replies = `@example_entrant_one wow count me in
@Example_Entrant_Two
much want @example_entrant_three and @example_entrant_four
@example_entrant_one again`;
const { entries, duplicates } = parseEntries(replies);
console.log(entries.map((e) => e.id).join(' '), '| duplicates:', duplicates);

const result = draw(seed, entries, 2);
console.log('winners:', result.winners.map((w) => w.id).join(', '));
console.log('check link: https://dogejs.com/x/giveaway/#' + encodeCheck(seed, 2, result.listHash));

// Anyone re-runs it from the revealed seed, the posted fingerprint and the same replies:
const check = verifyDraw({ seed, entries: replies, count: 2, commit: commitment(seed), listPrefix: result.listHash.slice(0, 16) });
console.log(check.ok, check.commitMatches, check.listMatches, check.winners.map((w) => w.id).join(', '));
