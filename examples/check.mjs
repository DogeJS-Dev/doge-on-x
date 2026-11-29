// Runs every example against the built package (npm run build first) and compares its output with the
// .out file next to it. The documentation pages show these files, so they cannot drift. `--write` updates them.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const write = process.argv.includes('--write');
let bad = 0;
for (const f of readdirSync(dir).filter((n) => n.endsWith('.mjs') && n !== 'check.mjs').sort()) {
  const out = execFileSync(process.execPath, [join(dir, f)], { encoding: 'utf8' });
  const want = join(dir, f.replace(/\.mjs$/, '.out'));
  if (write) writeFileSync(want, out);
  else if (readFileSync(want, 'utf8') !== out) {
    bad++;
    console.log(`${f}: output differs from ${f.replace(/\.mjs$/, '.out')}`);
  }
}
console.log(bad ? `${bad} example(s) differ` : 'examples: all outputs match');
process.exit(bad ? 1 : 0);
