// Check a proof link without xkit's checkProof: rebuild the signed text and verify it with @dogejs/signin.
import { createSignInMessage, verifySignIn } from '@dogejs/signin/verify';
import { decodeLink } from '@dogejs/xkit';

const link = process.argv[2] ?? 'https://dogejs.com/x/proof/#1~your_handle_goes_here~njrsdYxFzKyVfywip6LGRm6fYqTBRUi2wy~~a1b2c3d4e5f60718293a4b5c6d7e8f90~1795881600000~600~H5leXNWcUQ60BfOjclVK1W0KLOUcAAa9R33AdZm87RlCD0QbDURV3QrWSeX4zjDyYe90-vNCE4MHJfIqoJLYhHY~1862001234567890123~0f7663fa';
const d = decodeLink(link);
if (!d.ok || !d.record.proof) throw new Error('not a proof link: ' + (d.ok ? 'no signature' : d.reason));
const r = d.record;
const p = r.proof;
const uri = `https://${p.host}/x/proof/`;
const message = createSignInMessage({
  domain: p.host, address: r.address, uri, network: r.network, nonce: p.nonce,
  statement: `I am @${r.handle} on X. My Dogecoin address is ${r.address}.`,
  issuedAt: new Date(p.issued),
  expirationTime: p.expires ? new Date(p.issued + p.expires * 1000) : undefined,
});
const res = verifySignIn({
  message, signature: p.signature, now: p.issued, clockSkewSeconds: 0,
  expected: { domain: p.host, nonce: p.nonce, address: r.address, network: r.network, uri },
});
console.log(res.ok ? `signed by ${r.address} for @${r.handle}` : `refused: ${res.reason}`);
console.log(`post to look at: https://x.com/${r.handle}/status/${p.post}`);
