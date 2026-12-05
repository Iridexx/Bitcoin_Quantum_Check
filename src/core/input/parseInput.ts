import { address as baddress } from 'bitcoinjs-lib';
import { bytesToHex, hexToBytes, isHex } from '../bitcoin/bytes.js';
import { isEcdsaPubkey } from '../bitcoin/pubkey.js';
import { classifyScript } from '../bitcoin/script.js';
import type { AnalysisTarget } from '../model.js';

export type InputErrorCode =
  | 'EMPTY'
  | 'TOO_LONG'
  | 'SECRET_DETECTED'
  | 'XPUB_NOT_SUPPORTED_YET'
  | 'DESCRIPTOR_NOT_SUPPORTED_YET'
  | 'WRONG_NETWORK'
  | 'HEX64_AMBIGUOUS'
  | 'INVALID';

export type ParseResult = { ok: true; target: AnalysisTarget } | { ok: false; error: InputErrorCode };

const MAINNET = { pubKeyHash: 0x00, scriptHash: 0x05, bech32: 'bc' };
const TEST_BASE58 = new Set([0x6f, 0xc4]);
const TEST_HRPS = new Set(['tb', 'bcrt']);

/**
 * Turn user input into an analysis target. Accepts a mainnet address, or a raw
 * public key hex (analyzed as the P2PK output for that key).
 *
 * Refuses anything that looks like a secret (seed phrase, WIF private key,
 * extended private key) without echoing it back.
 */
export function parseInput(raw: string): ParseResult {
  const value = raw.trim();
  if (!value) return { ok: false, error: 'EMPTY' };
  if (value.length > 200) return { ok: false, error: looksLikeSeedPhrase(value) ? 'SECRET_DETECTED' : 'TOO_LONG' };
  if (looksLikeSecret(value)) return { ok: false, error: 'SECRET_DETECTED' };
  // 64 hex chars: could be a txid or a raw private key. Neither is analyzable here.
  if (/^[0-9a-fA-F]{64}$/.test(value)) return { ok: false, error: 'HEX64_AMBIGUOUS' };
  if (/^[xyztuvYZUV]pub[1-9A-HJ-NP-Za-km-z]{100,}$/.test(value)) return { ok: false, error: 'XPUB_NOT_SUPPORTED_YET' };
  if (/^[a-z]{2,8}\(/i.test(value)) return { ok: false, error: 'DESCRIPTOR_NOT_SUPPORTED_YET' };

  // Raw public key -> P2PK script <key> OP_CHECKSIG
  if (isHex(value) && (value.length === 66 || value.length === 130)) {
    const key = hexToBytes(value.toLowerCase());
    if (!isEcdsaPubkey(key)) return { ok: false, error: 'INVALID' };
    const script = new Uint8Array([key.length, ...key, 0xac]);
    return { ok: true, target: makeTarget('pubkey', bytesToHex(key), script) };
  }

  // Base58Check (P2PKH / P2SH)
  try {
    const { version, hash } = baddress.fromBase58Check(value);
    if (version === MAINNET.pubKeyHash) {
      return { ok: true, target: makeTarget('address', value, new Uint8Array([0x76, 0xa9, 0x14, ...hash, 0x88, 0xac])) };
    }
    if (version === MAINNET.scriptHash) {
      return { ok: true, target: makeTarget('address', value, new Uint8Array([0xa9, 0x14, ...hash, 0x87])) };
    }
    if (TEST_BASE58.has(version)) return { ok: false, error: 'WRONG_NETWORK' };
    return { ok: false, error: 'INVALID' };
  } catch {
    /* not base58 */
  }

  // Bech32 / Bech32m (BIP 173 / BIP 350). Mixed case is invalid by spec.
  if (value !== value.toLowerCase() && value !== value.toUpperCase()) return { ok: false, error: 'INVALID' };
  const lower = value.toLowerCase();
  try {
    const { version, prefix, data } = baddress.fromBech32(lower);
    if (TEST_HRPS.has(prefix)) return { ok: false, error: 'WRONG_NETWORK' };
    if (prefix !== MAINNET.bech32) return { ok: false, error: 'INVALID' };
    if (version < 0 || version > 16 || data.length < 2 || data.length > 40) return { ok: false, error: 'INVALID' };
    if (version === 0 && data.length !== 20 && data.length !== 32) return { ok: false, error: 'INVALID' };
    const versionOp = version === 0 ? 0x00 : 0x50 + version;
    return { ok: true, target: makeTarget('address', lower, new Uint8Array([versionOp, data.length, ...data])) };
  } catch {
    return { ok: false, error: 'INVALID' };
  }
}

function makeTarget(kind: AnalysisTarget['kind'], value: string, script: Uint8Array): AnalysisTarget {
  const c = classifyScript(script);
  return {
    kind,
    value,
    network: 'mainnet',
    scriptPubKey: bytesToHex(script),
    scriptType: c.type,
    ...(c.witnessVersion !== undefined ? { witnessVersion: c.witnessVersion } : {}),
    ...(c.witnessVersion === 2 && c.program?.length === 32 ? { p2mrCandidate: true } : {}),
  };
}

const BASE58 = '[1-9A-HJ-NP-Za-km-z]';

function looksLikeSeedPhrase(v: string): boolean {
  const words = v.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length >= 12 && words.every((w) => /^[a-zà-ü]{3,10}$/.test(w));
}

function looksLikeSecret(v: string): boolean {
  if (looksLikeSeedPhrase(v)) return true;
  // Extended private keys: xprv, yprv, zprv, tprv, uprv, vprv, Yprv, Zprv...
  if (new RegExp(`^[xyztuvYZUV]prv${BASE58}{100,}$`).test(v)) return true;
  // WIF private keys: mainnet 5... (51 chars) or K/L... (52 chars); testnet 9.../c...
  if (new RegExp(`^5${BASE58}{50}$`).test(v) || new RegExp(`^[KLc]${BASE58}{51}$`).test(v) || new RegExp(`^9${BASE58}{50}$`).test(v)) {
    try {
      const { version } = baddress.fromBase58Check(v);
      return version === 0x80 || version === 0xef;
    } catch {
      // fromBase58Check rejects 33/34-byte payloads; a valid checksum on that length is still a key.
      return true;
    }
  }
  return false;
}
