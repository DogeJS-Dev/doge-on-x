// Winners that are addresses -> a payout file for the DogeJS Wallet (Pay many) or the dogejs command line.
import { draw, parseDoge, parseEntries, payoutCsv } from '@dogejs/xkit';

const entries = parseEntries('DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L\nnUCAGGgZEPN1QyknmQe1oAku817bQAFKFt\n@example_entrant_one').entries;
const { winners } = draw('ab'.repeat(32), entries, 3);
const rows = winners.filter((w) => w.kind === 'address').map((w, i) => ({ address: w.id, koinu: parseDoge('25'), label: `giveaway winner ${i + 1}` }));
process.stdout.write(payoutCsv(rows));
