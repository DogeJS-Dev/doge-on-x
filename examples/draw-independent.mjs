// Re-run a DogeJS giveaway draw with no DogeJS code at all: Node's own crypto only.
import { createHash } from 'node:crypto';

const sha = (data) => createHash('sha256').update(data).digest();
const seed = '7f3a9c51e2d84b06a1f0c3e5d7b9a2c4e6f8091b3d5f7a9c0e2b4d6f8a1c3e5d';
const ids = ['@example_entrant_four', '@example_entrant_one', '@example_entrant_three', '@example_entrant_two']; // cleaned: "@" + lower case, de-duplicated
const count = 2;

ids.sort();                                                       // code-unit order
console.log('seed fingerprint', sha(seed).toString('hex'));       // = printf %s SEED | sha256sum
const listHash = sha(ids.join('\n')).toString('hex');
const key = sha(`${seed}\n${listHash}`);

let block = Buffer.alloc(0), pos = 0, counter = 0;
function u32() {                                                  // SHA-256 in counter mode
  if (pos + 4 > block.length) {
    const c = Buffer.alloc(key.length + 4);
    key.copy(c); c.writeUInt32BE(counter++, key.length);
    block = sha(c); pos = 0;
  }
  const v = block.readUInt32BE(pos); pos += 4; return v;
}
function below(n) {                                               // rejection sampling, no modulo bias
  const limit = Math.floor(2 ** 32 / n) * n;
  for (;;) { const v = u32(); if (v < limit) return v % n; }
}
const pool = ids.slice();
for (let i = 0; i < Math.min(count, pool.length); i++) {          // partial Fisher-Yates
  const j = i + below(pool.length - i);
  [pool[i], pool[j]] = [pool[j], pool[i]];
}
console.log('list fingerprint', listHash.slice(0, 16));
console.log('winners:', pool.slice(0, count).join(', '));
