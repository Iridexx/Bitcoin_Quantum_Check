/**
 * Synthetic cases (clearly NOT mainnet data) for script types where a small
 * real fixture was not captured yet: legacy P2SH multisig, bare multisig,
 * unknown witness versions, P2A, nonstandard. Keys used are public keys
 * copied from the mainnet fixtures; no private keys are involved anywhere.
 */
import { crypto } from 'bitcoinjs-lib';
import { describe, expect, it } from 'vitest';
import { bytesToHex, hexToBytes } from '../../src/core/bitcoin/bytes.js';
import { classifyScript } from '../../src/core/bitcoin/script.js';
import { evaluate } from '../../src/core/engine/analyze.js';
import { parseInput } from '../../src/core/input/parseInput.js';
import type { AnalysisTarget, NormalizedTx } from '../../src/core/model.js';
import { FIXED_NOW } from '../helpers.js';

const K1 = '02df6bdb13e4d173555b43464a8bbf1b4a8e04ac08b354afe5a08fed9bf4328936';
const K2 = '035d547b4f934ae51e9bdf045b386982b16ce28959dc228686a6dd2533a2ec6a37';
const MS = '52' + '21' + K1 + '21' + K2 + '52ae'; // 2-of-2 CHECKMULTISIG
const DS = { id: 'synthetic', name: 'synthetic', explorerUrl: 'https://example.invalid' };
const U = { txid: 'ab'.repeat(32), vout: 0, valueSat: 5000, status: { confirmed: true, blockHeight: 10 } };

function targetFromScript(scriptHex: string): AnalysisTarget {
  const c = classifyScript(hexToBytes(scriptHex));
  return { kind: 'address', value: 'synthetic', network: 'mainnet', scriptPubKey: scriptHex, scriptType: c.type };
}
function spendTx(prevScript: string, scriptSig: string, witness: string[] = [], confirmed = true): NormalizedTx {
  return {
    txid: 'cd'.repeat(32),
    status: confirmed ? { confirmed: true, blockHeight: 20 } : { confirmed: false },
    outputs: [],
    inputs: [{ prevTxid: 'ef'.repeat(32), prevVout: 0, coinbase: false, prevScriptPubKey: prevScript, prevValueSat: 1, scriptSig, witness }],
  };
}
const run = (t: AnalysisTarget, txs: NormalizedTx[]) =>
  evaluate({ target: t, activity: { txs, complete: true }, utxos: [U], tipHeight: 30, dataSource: DS, analyzedAt: FIXED_NOW() });

describe('synthetic: legacy P2SH multisig', () => {
  const script = 'a914' + bytesToHex(crypto.hash160(hexToBytes(MS))) + '87';
  const t = targetFromScript(script);
  // scriptSig: OP_0 <sig> <sig> <redeemScript>  (dummy 71-byte "signatures": the engine never checks signatures)
  const sig = '47' + '30'.repeat(71);
  const redeemPush = '4c' + (MS.length / 2).toString(16) + MS; // OP_PUSHDATA1

  it('never spent -> UNKNOWN_OR_PARTIAL / SCRIPT_NOT_REVEALED', () => {
    expect(run(t, []).utxos[0]).toMatchObject({ state: 'UNKNOWN_OR_PARTIAL', reason: 'SCRIPT_NOT_REVEALED' });
  });
  it('redeemScript revealed with keys -> SCRIPT_REVEALED_KEYS', () => {
    const r = run(t, [spendTx(script, '00' + sig + sig + redeemPush)]);
    expect(r.utxos[0]).toMatchObject({ state: 'SCRIPT_REVEALED_KEYS' });
    expect(r.utxos[0]!.evidence[0]).toMatchObject({ location: 'redeemScript', keys: [K1, K2], hashVerified: true });
  });
  it('redeemScript revealed only in mempool -> TEMPORARY_MEMPOOL_EXPOSURE', () => {
    expect(run(t, [spendTx(script, '00' + sig + sig + redeemPush, [], false)]).utxos[0]!.state).toBe('TEMPORARY_MEMPOOL_EXPOSURE');
  });
  it('redeemScript without keys (hashlock) -> UNKNOWN_OR_PARTIAL / SCRIPT_REVEALED_NO_KEYS', () => {
    const hashlock = 'a820' + '22'.repeat(32) + '87'; // OP_SHA256 <h> OP_EQUAL
    const s = 'a914' + bytesToHex(crypto.hash160(hexToBytes(hashlock))) + '87';
    const r = run(targetFromScript(s), [spendTx(s, '20' + '33'.repeat(32) + (hashlock.length / 2).toString(16) + hashlock)]);
    expect(r.utxos[0]).toMatchObject({ state: 'UNKNOWN_OR_PARTIAL', reason: 'SCRIPT_REVEALED_NO_KEYS' });
  });
});

describe('synthetic: other script types', () => {
  it('bare multisig output -> PUBLIC_KEY_IN_OUTPUT with both keys', () => {
    const r = run(targetFromScript(MS), []);
    expect(r.utxos[0]).toMatchObject({ state: 'PUBLIC_KEY_IN_OUTPUT', reason: 'BARE_MULTISIG_KEYS_IN_SCRIPT' });
    expect(r.utxos[0]!.evidence[0]!.keys).toEqual([K1, K2]);
  });
  it('witness v2 (BIP-360 P2MR draft shape) -> UNKNOWN_OR_PARTIAL, flagged as candidate only', () => {
    const p = parseInput('bc1zzmv50jjgxxhww6ve4g5zpewrkjqhr06fyujpm20tuezdlxmfphcqfc80ve');
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.target).toMatchObject({ scriptType: 'witness_unknown', witnessVersion: 2, p2mrCandidate: true });
    expect(run(p.target, []).utxos[0]).toMatchObject({ state: 'UNKNOWN_OR_PARTIAL', reason: 'UNSUPPORTED_WITNESS_VERSION' });
  });
  it('P2A anchor -> UNKNOWN_OR_PARTIAL / ANCHOR_OUTPUT', () => {
    expect(classifyScript(hexToBytes('51024e73')).type).toBe('p2a');
    expect(run(targetFromScript('51024e73'), []).utxos[0]!.reason).toBe('ANCHOR_OUTPUT');
  });
  it('nonstandard script -> UNKNOWN_OR_PARTIAL / NONSTANDARD_SCRIPT', () => {
    expect(run(targetFromScript('7551'), []).utxos[0]).toMatchObject({ state: 'UNKNOWN_OR_PARTIAL', reason: 'NONSTANDARD_SCRIPT' });
  });
  it('P2WPKH witness with a key that does not hash to the program is ignored', () => {
    const t = targetFromScript('0014' + '00'.repeat(20));
    const r = run(t, [spendTx(t.scriptPubKey, '', ['30'.repeat(71), K1])]);
    expect(r.utxos[0]!.state).toBe('HASH_ONLY_NOT_YET_REVEALED');
  });
});
