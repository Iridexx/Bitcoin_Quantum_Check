/**
 * Shape checks for secp256k1 public keys as they appear in scripts.
 * These are format checks only (prefix + length). Where a key is bound to a
 * hash commitment (P2PKH, P2WPKH, P2SH, P2WSH) the engine additionally
 * verifies the hash, which is the real proof that the key belongs to the output.
 */
export function isCompressedPubkey(b: Uint8Array): boolean {
  return b.length === 33 && (b[0] === 0x02 || b[0] === 0x03);
}

export function isUncompressedPubkey(b: Uint8Array): boolean {
  // 0x06/0x07 are legacy "hybrid" encodings, accepted by old consensus rules.
  return b.length === 65 && (b[0] === 0x04 || b[0] === 0x06 || b[0] === 0x07);
}

export function isEcdsaPubkey(b: Uint8Array): boolean {
  return isCompressedPubkey(b) || isUncompressedPubkey(b);
}
