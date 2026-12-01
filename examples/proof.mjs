// Create a proof with a test key (test network, no value) and verify it.
import { sha256 } from '@noble/hashes/sha256';
import { encodeWif, getNetwork, getPublicKey, p2pkhAddress, signMessage } from '@dogejs/core';
import { checkProof, decodeLink, hasProofBadge, proofLink, proofMessage } from '@dogejs/xkit';

// A throwaway key made from a public phrase: never use a key like this for real coins.
const net = getNetwork('testnet');
const priv = sha256(new TextEncoder().encode('dogejs docs example key, test network only'));
const wif = encodeWif(priv, { network: net });
const address = p2pkhAddress(getPublicKey(priv), net);

const record = {
  handle: 'your_handle_goes_here', address, network: 'testnet',
  proof: { host: 'dogejs.com', nonce: 'a1b2c3d4e5f60718293a4b5c6d7e8f90', issued: Date.UTC(2026, 10, 28, 16, 0, 0), expires: 600, signature: '', post: '' },
};
const message = proofMessage(record);            // the exact text the wallet signs
record.proof.signature = signMessage(message, wif); // what a wallet returns (base64, 88 characters)
console.log(message);

console.log(checkProof(record));                 // the signature checks out
console.log(hasProofBadge(record));              // false: no post id yet
record.proof.post = '1862001234567890123';       // the id of the post that carries the proof
const link = proofLink(record);
console.log(link.length, hasProofBadge(decodeLink(link).record));

// Change one letter of the handle: the same signature no longer matches.
console.log(checkProof({ ...record, handle: 'your_handle_goes_there' }));
