/** Address and secret checks, through @dogejs/core's small subpath entries (so page bundles stay small). */
import { decodeAddress, detectAddressNetworks } from '@dogejs/core/address';
import { isValidWif } from '@dogejs/core/keys';

export type Network = 'mainnet' | 'testnet';

/** The network an address belongs to, or null when it is not a valid Dogecoin address. */
export function addressNetwork(address: string): Network | null {
  const a = typeof address === 'string' ? address.trim() : '';
  if (!a || a.length > 40 || a !== address) return null;
  let names: string[] = [];
  try {
    names = detectAddressNetworks(a).map((n) => n.name);
    decodeAddress(a);
  } catch {
    return null;
  }
  if (names.includes('mainnet')) return 'mainnet';
  if (names.includes('testnet')) return 'testnet';
  return null;
}

/** A plain hint for an address that is not valid yet (same words as the other DogeJS apps). */
export function addressHint(v: string): string {
  if (/\s/.test(v)) return 'An address has no spaces. Paste just the address.';
  if (/^(bc1|0x|ltc|bnb)/i.test(v) || /^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(v)) return 'That is not a Dogecoin address. Dogecoin addresses start with D.';
  if (v.length < 34) return 'Not finished yet. A Dogecoin address has 34 characters and starts with D.';
  if (v.length > 34) return 'That is too long for a Dogecoin address. Check that you copied only the address.';
  if (!/^[D9A]/.test(v)) return 'Dogecoin addresses start with D. Check what you copied.';
  return 'One character looks wrong. Copy the address again from your wallet.';
}

/** True when the text looks like a private key, extended key, hex key or recovery phrase. Never kept in a page. */
export function looksSecret(value: string): boolean {
  const t = value.trim();
  if (!t) return false;
  const words = t.split(/\s+/);
  if (words.length >= 8 && words.every((w) => /^[a-z]{3,10}$/.test(w))) return true;
  if (/^(xprv|dgpv|tprv|kprv)[1-9A-HJ-NP-Za-km-z]{20,}$/.test(t)) return true;
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(t)) return true;
  try {
    if (isValidWif(t)) return true;
  } catch {
    /* not a key */
  }
  return false;
}
