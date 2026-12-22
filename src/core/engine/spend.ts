import { bytesEqual, bytesToHex, hexToBytes } from '../bitcoin/bytes.js';
import { hash160, sha256 } from '../bitcoin/hashes.js';
import { isEcdsaPubkey } from '../bitcoin/pubkey.js';
import { classifyScript, ecdsaKeysInScript, pushes, xonlyKeysInTapscript, type ClassifiedScript } from '../bitcoin/script.js';
import type { Evidence, NormalizedInput, Revelation, TxStatus } from '../model.js';

/**
 * Inspect one input that spends an output locked by `locking` and return what
 * the spend reveals. Every key or script returned here has been checked
 * against the hash commitment of the output whenever the script type has one.
 * If the commitment does not match, nothing is returned: better "unknown" than
 * a wrong classification.
 */
export function analyzeSpend(
  locking: ClassifiedScript,
  input: NormalizedInput,
  txid: string,
  vin: number,
  status: TxStatus,
): Revelation | null {
  const base = {
    txid,
    vin,
    confirmed: status.confirmed,
    ...(status.blockHeight !== undefined ? { blockHeight: status.blockHeight } : {}),
  };
  const scriptSig = hexToBytes(input.scriptSig);
  const witness = input.witness.map(hexToBytes);

  switch (locking.type) {
    case 'p2pkh': {
      const p = pushes(scriptSig);
      const key = p?.[p.length - 1];
      if (!key || !isEcdsaPubkey(key) || !bytesEqual(hash160(key), locking.program!)) return null;
      return keyRevelation(key, { ...base, location: 'scriptSig' });
    }
    case 'p2wpkh': {
      const key = witness[1];
      if (witness.length !== 2 || !key || !isEcdsaPubkey(key) || !bytesEqual(hash160(key), locking.program!)) return null;
      return keyRevelation(key, { ...base, location: 'witness' });
    }
    case 'p2sh': {
      const p = pushes(scriptSig);
      const redeem = p?.[p.length - 1];
      if (!redeem || !bytesEqual(hash160(redeem), locking.program!)) return null;
      const inner = classifyScript(redeem);
      if (inner.type === 'p2wpkh') {
        const key = witness[1];
        if (witness.length !== 2 || !key || !isEcdsaPubkey(key) || !bytesEqual(hash160(key), inner.program!)) return null;
        return keyRevelation(key, { ...base, location: 'witness (P2SH-P2WPKH)' }, redeem);
      }
      if (inner.type === 'p2wsh') {
        const ws = witness[witness.length - 1];
        if (!ws || !bytesEqual(sha256(ws), inner.program!)) return null;
        return scriptRevelation(ws, { ...base, location: 'witnessScript (P2SH-P2WSH)' });
      }
      return scriptRevelation(redeem, { ...base, location: 'redeemScript' });
    }
    case 'p2wsh': {
      const ws = witness[witness.length - 1];
      if (!ws || !bytesEqual(sha256(ws), locking.program!)) return null;
      return scriptRevelation(ws, { ...base, location: 'witnessScript' });
    }
    case 'p2tr': {
      // BIP 341: strip the annex (last element starting with 0x50, when >= 2 elements).
      let stack = witness;
      if (stack.length >= 2 && stack[stack.length - 1]![0] === 0x50) stack = stack.slice(0, -1);
      if (stack.length === 1) {
        // Key path: a single Schnorr signature. Reveals nothing new: the output key was already public.
        return {
          kind: 'TAPROOT_KEY_PATH',
          keys: [],
          evidence: { ...base, kind: 'TAPROOT_KEY_PATH', keys: [], location: 'witness' },
        };
      }
      if (stack.length >= 2) {
        const control = stack[stack.length - 1]!;
        const leaf = stack[stack.length - 2]!;
        // Control block: 1 byte (leaf version | parity) + 32-byte internal key + 32*m path.
        if (control.length < 33 || (control.length - 33) % 32 !== 0) return null;
        const internalKey = control.slice(1, 33);
        const leafKeys = xonlyKeysInTapscript(leaf);
        const keys = [internalKey, ...leafKeys].map(bytesToHex);
        return {
          kind: 'TAPROOT_SCRIPT_PATH',
          keys,
          script: bytesToHex(leaf),
          evidence: {
            ...base,
            kind: 'TAPROOT_SCRIPT_PATH',
            keys,
            script: bytesToHex(leaf),
            location: 'tapscript + control block',
          },
        };
      }
      return null;
    }
    default:
      // P2PK / bare multisig: spending reveals only signatures; keys were already in the output.
      return null;
  }
}

function keyRevelation(key: Uint8Array, ev: Omit<Evidence, 'kind' | 'keys'>, redeem?: Uint8Array): Revelation {
  const k = bytesToHex(key);
  return {
    kind: 'KEY',
    keys: [k],
    ...(redeem ? { script: bytesToHex(redeem) } : {}),
    evidence: { ...ev, kind: 'SPEND_REVEALED_KEY', keys: [k], hashVerified: true },
  };
}

function scriptRevelation(script: Uint8Array, ev: Omit<Evidence, 'kind' | 'keys'>): Revelation {
  const keys = ecdsaKeysInScript(script).map(bytesToHex);
  const s = bytesToHex(script);
  return {
    kind: 'SCRIPT',
    keys,
    script: s,
    evidence: { ...ev, kind: 'SPEND_REVEALED_SCRIPT', keys, script: s, hashVerified: true },
  };
}
