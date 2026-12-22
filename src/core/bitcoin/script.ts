import { opcodes, script as bscript } from 'bitcoinjs-lib';
import type { ScriptType } from '../model.js';
import { isEcdsaPubkey } from './pubkey.js';

export interface ClassifiedScript {
  type: ScriptType;
  /** Hash or key committed in the script (20/32-byte hash, witness program, or pubkey). */
  program?: Uint8Array;
  witnessVersion?: number;
  /** Public keys directly present in the output script. */
  keys: Uint8Array[];
}

const OP_0 = opcodes.OP_0;
const OP_1 = opcodes.OP_1;
const OP_16 = opcodes.OP_16;

/**
 * Classify an output script by its bytes (never by address prefix).
 * Byte-level templates follow Bitcoin Core's Solver (script/solver.cpp).
 */
export function classifyScript(s: Uint8Array): ClassifiedScript {
  const n = s.length;

  // P2PKH: OP_DUP OP_HASH160 <20> OP_EQUALVERIFY OP_CHECKSIG
  if (n === 25 && s[0] === 0x76 && s[1] === 0xa9 && s[2] === 0x14 && s[23] === 0x88 && s[24] === 0xac) {
    return { type: 'p2pkh', program: s.slice(3, 23), keys: [] };
  }
  // P2SH: OP_HASH160 <20> OP_EQUAL
  if (n === 23 && s[0] === 0xa9 && s[1] === 0x14 && s[22] === 0x87) {
    return { type: 'p2sh', program: s.slice(2, 22), keys: [] };
  }
  // P2PK: <33|65 pubkey> OP_CHECKSIG
  if ((n === 35 && s[0] === 33) || (n === 67 && s[0] === 65)) {
    const key = s.slice(1, n - 1);
    if (s[n - 1] === 0xac && isEcdsaPubkey(key)) return { type: 'p2pk', program: key, keys: [key] };
  }
  // OP_RETURN
  if (n >= 1 && s[0] === opcodes.OP_RETURN) return { type: 'op_return', keys: [] };

  // Witness programs: <version opcode> <push 2..40 bytes>
  if (n >= 4 && n <= 42 && (s[0] === OP_0 || (s[0]! >= OP_1 && s[0]! <= OP_16)) && s[1] === n - 2) {
    const version = s[0] === OP_0 ? 0 : s[0]! - OP_1 + 1;
    const program = s.slice(2);
    if (version === 0 && program.length === 20) return { type: 'p2wpkh', program, witnessVersion: 0, keys: [] };
    if (version === 0 && program.length === 32) return { type: 'p2wsh', program, witnessVersion: 0, keys: [] };
    if (version === 1 && program.length === 32) return { type: 'p2tr', program, witnessVersion: 1, keys: [program] };
    // Pay-to-Anchor (P2A): OP_1 <0x4e73>, keyless.
    if (version === 1 && program.length === 2 && program[0] === 0x4e && program[1] === 0x73) {
      return { type: 'p2a', program, witnessVersion: 1, keys: [] };
    }
    if (version !== 0) return { type: 'witness_unknown', program, witnessVersion: version, keys: [] };
    return { type: 'nonstandard', keys: [] };
  }

  // Bare multisig: OP_m <keys...> OP_n OP_CHECKMULTISIG
  const ms = parseMultisig(s);
  if (ms) return { type: 'bare_multisig', keys: ms };

  return { type: 'nonstandard', keys: [] };
}

/** Returns the keys of a standard m-of-n CHECKMULTISIG script, or null. */
export function parseMultisig(s: Uint8Array): Uint8Array[] | null {
  const chunks = safeDecompile(s);
  if (!chunks || chunks.length < 4) return null;
  const last = chunks[chunks.length - 1];
  if (last !== opcodes.OP_CHECKMULTISIG) return null;
  const m = smallInt(chunks[0]);
  const nKeys = smallInt(chunks[chunks.length - 2]);
  if (m === null || nKeys === null || m < 1 || nKeys < m || chunks.length !== nKeys + 3) return null;
  const keys: Uint8Array[] = [];
  for (let i = 1; i <= nKeys; i++) {
    const c = chunks[i];
    if (!(c instanceof Uint8Array) || !isEcdsaPubkey(c)) return null;
    keys.push(c);
  }
  return keys;
}

function smallInt(c: number | Uint8Array | undefined): number | null {
  if (typeof c !== 'number') return null;
  if (c === OP_0) return 0;
  if (c >= OP_1 && c <= OP_16) return c - OP_1 + 1;
  return null;
}

export type Chunk = number | Uint8Array;

export function safeDecompile(s: Uint8Array): Chunk[] | null {
  try {
    return bscript.decompile(s) as Chunk[] | null;
  } catch {
    return null;
  }
}

/** Data pushes of a scriptSig, in order. Returns null if the scriptSig is not push-only. */
export function pushes(scriptSig: Uint8Array): Uint8Array[] | null {
  const chunks = safeDecompile(scriptSig);
  if (!chunks) return null;
  const out: Uint8Array[] = [];
  for (const c of chunks) {
    if (c instanceof Uint8Array) out.push(c);
    else if (c === OP_0) out.push(new Uint8Array(0));
    else if (c >= OP_1 && c <= OP_16) out.push(Uint8Array.of(c - OP_1 + 1));
    else if (c === opcodes.OP_1NEGATE) out.push(Uint8Array.of(0x81));
    else return null;
  }
  return out;
}

/**
 * ECDSA public keys found in a revealed legacy/segwit-v0 script
 * (redeemScript / witnessScript): any push that has the shape of a pubkey.
 */
export function ecdsaKeysInScript(s: Uint8Array): Uint8Array[] {
  const chunks = safeDecompile(s);
  if (!chunks) return [];
  return dedupe(chunks.filter((c): c is Uint8Array => c instanceof Uint8Array && isEcdsaPubkey(c)));
}

const TAPSCRIPT_SIG_OPS = new Set<number>([
  opcodes.OP_CHECKSIG,
  opcodes.OP_CHECKSIGVERIFY,
  opcodes.OP_CHECKSIGADD ?? 0xba,
]);

/** x-only keys in a tapscript leaf: 32-byte pushes consumed by a signature opcode. */
export function xonlyKeysInTapscript(s: Uint8Array): Uint8Array[] {
  const chunks = safeDecompile(s);
  if (!chunks) return [];
  const keys: Uint8Array[] = [];
  for (let i = 0; i < chunks.length - 1; i++) {
    const c = chunks[i];
    const next = chunks[i + 1];
    if (c instanceof Uint8Array && c.length === 32 && typeof next === 'number' && TAPSCRIPT_SIG_OPS.has(next)) {
      keys.push(c);
    }
  }
  return dedupe(keys);
}

function dedupe(list: Uint8Array[]): Uint8Array[] {
  const seen = new Set<string>();
  const out: Uint8Array[] = [];
  for (const k of list) {
    const id = Array.from(k).join(',');
    if (!seen.has(id)) {
      seen.add(id);
      out.push(k);
    }
  }
  return out;
}
