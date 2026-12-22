import { crypto } from 'bitcoinjs-lib';
import { bytesToHex, reverseBytes } from './bytes.js';

export const hash160 = (data: Uint8Array): Uint8Array => crypto.hash160(data);
export const sha256 = (data: Uint8Array): Uint8Array => crypto.sha256(data);

/**
 * Electrum/Esplora "scripthash": sha256(scriptPubKey), byte-reversed, hex.
 * Lets us query any output script (including P2PK, which has no address).
 */
export function scriptHash(scriptPubKey: Uint8Array): string {
  return bytesToHex(reverseBytes(sha256(scriptPubKey)));
}
