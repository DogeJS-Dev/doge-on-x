/**
 * "This Dogecoin address is mine on X", without any API.
 *
 * 1. The owner signs a DogeJS sign-in challenge (the same text format and wallet pop-up as Sign in with Doge) whose
 *    statement is exactly `I am @<handle> on X. My Dogecoin address is <address>.`
 * 2. The proof link carries the handle, the address and the challenge fields; anyone's browser rebuilds the exact
 *    text and checks the signature against the address.
 * 3. The owner posts the link from that X account and adds the post's id to the link. The signature ties the address
 *    to the words "I am @handle"; the post being on @handle's account ties the account to the address.
 *
 * The challenge's expiry only limits how long the wallet request was valid; a proof is a statement of what was signed
 * at that time, so the check is made at the signing time (and the page shows that date).
 */
import { decodeAddress } from '@dogejs/core/address';
import { createSignInMessage, verifySignIn, type SignInFields } from '@dogejs/signin/verify';
import type { Network } from './address.js';
import { DOGEJS_HOST, MAX_EXPIRES, originOf, sigToUrl, type Proof, type XRecord } from './codec.js';
import { HANDLE_RE } from './handle.js';

export const PROOF_PATH = '/x/proof/';

export function proofStatement(handle: string, address: string): string {
  return `I am @${handle} on X. My Dogecoin address is ${address}.`;
}

/** The exact sign-in text for a record with a proof. Throws when a field is not valid. */
export function proofMessage(r: XRecord & { proof: Proof }): string {
  const p = r.proof;
  return createSignInMessage({
    domain: p.host,
    address: r.address,
    statement: proofStatement(r.handle, r.address),
    uri: originOf(p.host) + PROOF_PATH,
    network: r.network,
    nonce: p.nonce,
    issuedAt: new Date(p.issued),
    expirationTime: p.expires ? new Date(p.issued + p.expires * 1000) : undefined,
  });
}

export type ProofCheck =
  | { ok: true; signedAt: number; host: string }
  | { ok: false; reason: 'none' | 'other_site' | 'not_p2pkh' | 'bad_signature' | 'malformed' };

/**
 * Checks the signature in a record. `allowedHosts`: the sites whose proofs this page accepts (dogejs.com and, for
 * local testing, the page's own host). Never throws.
 */
export function checkProof(r: XRecord, allowedHosts: readonly string[] = [DOGEJS_HOST]): ProofCheck {
  const p = r.proof;
  if (!p) return { ok: false, reason: 'none' };
  if (!allowedHosts.includes(p.host)) return { ok: false, reason: 'other_site' };
  if (!HANDLE_RE.test(r.handle)) return { ok: false, reason: 'malformed' };
  try {
    if (decodeAddress(r.address).type !== 'p2pkh') return { ok: false, reason: 'not_p2pkh' };
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  let message: string;
  try {
    message = proofMessage(r as XRecord & { proof: Proof });
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  const res = verifySignIn({
    message,
    signature: p.signature,
    expected: { domain: p.host, nonce: p.nonce, address: r.address, network: r.network, uri: originOf(p.host) + PROOF_PATH },
    now: p.issued,
    clockSkewSeconds: 0,
  });
  if (!res.ok) return { ok: false, reason: res.reason === 'malformed_message' ? 'malformed' : 'bad_signature' };
  return { ok: true, signedAt: p.issued, host: p.host };
}

/** Plain words for a failed check. */
export function proofProblem(reason: Exclude<ProofCheck, { ok: true }>['reason']): string {
  switch (reason) {
    case 'none':
      return 'This link has no signature.';
    case 'other_site':
      return 'This proof was signed for a different website, so this page does not accept it.';
    case 'not_p2pkh':
      return 'Proofs work with regular addresses that start with D (or n on the test network).';
    case 'bad_signature':
      return 'The signature does not match this address and username. The link may have been changed.';
    default:
      return 'This proof is not complete. Ask for the link again.';
  }
}

/** Challenge settings for the <doge-signin> element on the proof page. */
export function challengeAttrs(handle: string, address: string, network: Network, host: string): Record<string, string> {
  return {
    statement: proofStatement(handle, address),
    domain: host,
    uri: originOf(host) + PROOF_PATH,
    network,
    'expires-in': '600',
  };
}

/**
 * Turns what the sign-in element reports (`doge-signin:verified`: fields + signature) into a record with a proof,
 * after checking that it is exactly the proof we asked for. Returns a reason when it is not.
 */
export function recordFromSignIn(
  handle: string,
  address: string,
  detail: { address: string; fields: SignInFields; signature: string },
  allowedHosts: readonly string[],
): { ok: true; record: XRecord } | { ok: false; reason: 'other_address' | 'not_ours' } {
  const f = detail.fields;
  if (detail.address !== address || f.address !== address) return { ok: false, reason: 'other_address' };
  if (f.statement !== proofStatement(handle, address)) return { ok: false, reason: 'not_ours' };
  if (!allowedHosts.includes(f.domain) || f.uri !== originOf(f.domain) + PROOF_PATH) return { ok: false, reason: 'not_ours' };
  if (f.notBefore !== undefined || f.requestId !== undefined || f.resources !== undefined) return { ok: false, reason: 'not_ours' };
  const issued = Date.parse(f.issuedAt);
  if (!Number.isFinite(issued) || new Date(issued).toISOString() !== f.issuedAt) return { ok: false, reason: 'not_ours' };
  let expires = 0;
  if (f.expirationTime !== undefined) {
    const e = Date.parse(f.expirationTime);
    if (!Number.isFinite(e) || new Date(e).toISOString() !== f.expirationTime) return { ok: false, reason: 'not_ours' };
    const d = (e - issued) / 1000;
    if (!Number.isInteger(d) || d < 1 || d > MAX_EXPIRES) return { ok: false, reason: 'not_ours' };
    expires = d;
  }
  if (!sigToUrl(detail.signature)) return { ok: false, reason: 'not_ours' };
  const network = f.network;
  const record: XRecord = { handle, address, network, proof: { host: f.domain, nonce: f.nonce, issued, expires, signature: detail.signature, post: '' } };
  const check = checkProof(record, allowedHosts);
  return check.ok ? { ok: true, record } : { ok: false, reason: 'not_ours' };
}

/** The proof badge rule for tip pages: a valid signature for this handle and address AND the id of the post. */
export function hasProofBadge(r: XRecord, allowedHosts: readonly string[] = [DOGEJS_HOST]): boolean {
  return !!r.proof && r.proof.post !== '' && checkProof(r, allowedHosts).ok;
}
