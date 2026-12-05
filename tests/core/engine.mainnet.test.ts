/**
 * Classification tests on REAL Bitcoin mainnet transactions (tests/fixtures/mainnet).
 * Each fixture is a "closed world": the engine sees only the listed txs, so an
 * output counts as unspent if no listed tx spends it. Expected states follow
 * docs/CLASSIFICATION_MATRIX.md.
 */
import { address as baddress } from 'bitcoinjs-lib';
import { describe, expect, it } from 'vitest';
import { hexToBytes } from '../../src/core/bitcoin/bytes.js';
import { analyze, evaluate } from '../../src/core/engine/analyze.js';
import { parseInput } from '../../src/core/input/parseInput.js';
import type { AnalysisTarget, UtxoRef } from '../../src/core/model.js';
import { FIXED_NOW, mainnetSource } from '../helpers.js';

const T = {
  blk9coinbase: '0437cd7f8525ceed2324359c2d0ba26006d92d856a9c20fa0241106ee5a597c9',
  blk170: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
  halFund1: 'b9f114e72fa39bd443fe40e0d55354cd7d2b6e9c5dd5afa819cd80c9b6681973',
  halFund2: '9b6068145b64c422a7a8f9d3d0880f5bcfcb29669e20dea3c839b58acaf50ad3',
  halSpend: '6f2378ed02a4222828ead8fb65b8b1ae051dbdecc59d2f1d4c786ca3065630a9',
  trSpendKeyPath: '878e38eba33c3fd8823bb088b5d78fddd0dccb14947f1e2a307580c9d11773b6',
  trFund: 'bee637524ab2c7dc99e54c2a2c47dc43e6c4da2fbbfb3fa918535534677b0ebd',
  wpkhFund: '9a763a9e61d05743ca4c781e350e11849f931845233b4c4293d0b5f89d115a26',
  wpkhSpend: '36177e5842f6f7153bf176d77867a305497f1f49bea200c80303f2c7f8391b33',
  trScriptFund: '8592b9d3a317cd84286556b4a149ad1c436a826c90e9fb16c1fe189bdf991931',
  trScriptSpend: 'e0e14bd95567ccdb426c2185f7bdbb06abbcb3ddee9f4d4cd276c0ee430424ef',
  nestedWpkhSpend: '7fc4180cf5d39758d402be7343e7d9a287f81cbc9d82b49ca14a467f3f5a1cbe',
  p2wshMultisigSpend: 'ef11163f527983d08c8ebacb2f6e51a4cc67d99016d5451596988e782d717ed2',
};

const SATOSHI_BLK9_KEY =
  '0411db93e1dcdb8a016b49840f8c53bc1eb68a382e97b1482ecad7b148a6909a5cb2e0eaddfb84ccf9744464f82e160bfa9b8b64f9d4c03f999b8643f656b412a3';
const HAL_KEY =
  '04ae1a62fe09c5f51b13905f07f06b99a2f7159b2225f374cd378d71302fa28414e7aab37397f554a7df5f142c21c1b7303b8a0626f1baded5c72a704f7e6cd84c';

function target(input: string): AnalysisTarget {
  const p = parseInput(input);
  if (!p.ok) throw new Error(`bad fixture input: ${p.error}`);
  return p.target;
}
const addrOf = (scriptHex: string) =>
  scriptHex.startsWith('5120')
    ? baddress.toBech32(hexToBytes(scriptHex.slice(4)), 1, 'bc') // fromOutputScript needs an ECC lib for P2TR
    : baddress.fromOutputScript(hexToBytes(scriptHex));

/** A synthetic UTXO on a real script, for scripts whose real UTXOs are not in the fixture set. */
const SYNTH_UTXO: UtxoRef = { txid: 'ab'.repeat(32), vout: 0, valueSat: 10_000, status: { confirmed: true, blockHeight: 978900 } };

async function evalWithSyntheticUtxo(t: AnalysisTarget, src: ReturnType<typeof mainnetSource>) {
  const activity = await src.getScriptActivity(hexToBytes(t.scriptPubKey));
  return evaluate({ target: t, activity, utxos: [SYNTH_UTXO], tipHeight: 978900, dataSource: src.info, analyzedAt: FIXED_NOW() });
}

describe('P2PK (fixture 1): key in the output script', () => {
  it('block 9 coinbase key: every UTXO is PUBLIC_KEY_IN_OUTPUT', async () => {
    const t = target(SATOSHI_BLK9_KEY);
    expect(t.scriptType).toBe('p2pk');
    const r = await analyze(t, mainnetSource([T.blk9coinbase, T.blk170]), { now: FIXED_NOW });
    // Block 9 coinbase output was spent in block 170; the change output back to the same key remains.
    expect(r.history).toEqual({ txCount: 2, fundingOutputs: 2, spentOutputs: 1 });
    expect(r.utxos).toHaveLength(1);
    expect(r.utxos[0]).toMatchObject({ txid: T.blk170, vout: 1, valueSat: 4_000_000_000, state: 'PUBLIC_KEY_IN_OUTPUT', reason: 'P2PK_KEY_IN_SCRIPT' });
    expect(r.utxos[0]!.evidence[0]!.keys).toEqual([SATOSHI_BLK9_KEY]);
    expect(r.summary.label).toBe('PERSISTENT_EXPOSURE_DETECTED');
    expect(r.scriptExposure).toBe('KEY_PUBLIC');
  });
});

describe('P2PKH (fixtures 2-4): hash only until spent; reuse exposes later UTXOs', () => {
  const HAL = '1Q2TWHE3GMdB6BZKafqwxXtWAWgFt5Jvm3';

  it('never spent in the analyzed data -> HASH_ONLY_NOT_YET_REVEALED', async () => {
    const r = await analyze(target(HAL), mainnetSource([T.trSpendKeyPath]), { now: FIXED_NOW });
    expect(r.utxos).toHaveLength(1);
    expect(r.utxos[0]).toMatchObject({ txid: T.trSpendKeyPath, vout: 1, state: 'HASH_ONLY_NOT_YET_REVEALED', reason: 'NO_REVELATION_FOUND' });
    expect(r.summary.label).toBe('EXPOSURE_NOT_DETECTED');
    expect(r.scriptExposure).toBe('NOT_REVEALED');
  });

  it('spent (key in scriptSig, hash160 verified) + reused -> PUBLIC_KEY_PREVIOUSLY_REVEALED', async () => {
    const r = await analyze(target(HAL), mainnetSource([T.halFund1, T.halFund2, T.halSpend, T.trSpendKeyPath]), { now: FIXED_NOW });
    expect(r.history.spentOutputs).toBe(2); // halSpend vin1 + vin2 spend our two funding outputs
    expect(r.utxos).toHaveLength(1);
    const u = r.utxos[0]!;
    expect(u).toMatchObject({ txid: T.trSpendKeyPath, vout: 1, state: 'PUBLIC_KEY_PREVIOUSLY_REVEALED', reason: 'KEY_REVEALED_IN_SPEND' });
    expect(u.evidence[0]).toMatchObject({ kind: 'SPEND_REVEALED_KEY', txid: T.halSpend, keys: [HAL_KEY], location: 'scriptSig', hashVerified: true, blockHeight: 972020 });
    expect(r.revelations).toHaveLength(1); // same key revealed twice, deduplicated
    expect(r.limitations).toContain('CROSS_TYPE_KEY_REUSE_NOT_CHECKED');
  });

  it('key revealed only by an unconfirmed spend -> TEMPORARY_MEMPOOL_EXPOSURE', async () => {
    const r = await analyze(target(HAL), mainnetSource([T.halFund1, T.halSpend, T.trSpendKeyPath], { unconfirmed: [T.halSpend] }), { now: FIXED_NOW });
    expect(r.utxos[0]).toMatchObject({ state: 'TEMPORARY_MEMPOOL_EXPOSURE', reason: 'KEY_REVEALED_IN_UNCONFIRMED_SPEND' });
    expect(r.summary.label).toBe('TEMPORARY_EXPOSURE_OBSERVED');
    expect(r.scriptExposure).toBe('KEY_PUBLIC_UNCONFIRMED');
  });

  it('incomplete history and no revelation -> UNKNOWN_OR_PARTIAL, never hash-only', async () => {
    const src = mainnetSource([T.trSpendKeyPath]);
    const t = target(HAL);
    const activity = await src.getScriptActivity(hexToBytes(t.scriptPubKey));
    const utxos = await src.getScriptUtxos(hexToBytes(t.scriptPubKey));
    const r = evaluate({ target: t, activity: { ...activity, complete: false }, utxos, tipHeight: null, dataSource: src.info, analyzedAt: FIXED_NOW() });
    expect(r.utxos[0]).toMatchObject({ state: 'UNKNOWN_OR_PARTIAL', reason: 'HISTORY_INCOMPLETE' });
    expect(r.limitations).toContain('HISTORY_INCOMPLETE');
    expect(r.summary.label).toBe('PARTIAL_ANALYSIS');
  });
});

describe('P2WPKH (fixtures 5-6)', () => {
  const WPKH = 'bc1qv7m680y42mhaz2nn6lkndykm7ydfu5kyj6ta9j';

  it('unspent, never spent -> HASH_ONLY_NOT_YET_REVEALED', async () => {
    const r = await analyze(target(WPKH), mainnetSource([T.wpkhFund]), { now: FIXED_NOW });
    expect(r.utxos.map((u) => [u.txid, u.vout, u.state])).toEqual([[T.wpkhFund, 1, 'HASH_ONLY_NOT_YET_REVEALED']]);
  });

  it('spent (key in witness) with change back to the same address -> PUBLIC_KEY_PREVIOUSLY_REVEALED', async () => {
    const r = await analyze(target(WPKH), mainnetSource([T.wpkhFund, T.wpkhSpend]), { now: FIXED_NOW });
    expect(r.utxos).toHaveLength(1);
    expect(r.utxos[0]).toMatchObject({ txid: T.wpkhSpend, vout: 1, state: 'PUBLIC_KEY_PREVIOUSLY_REVEALED' });
    expect(r.utxos[0]!.evidence[0]).toMatchObject({
      txid: T.wpkhSpend,
      vin: 0,
      location: 'witness',
      hashVerified: true,
      keys: ['02b09855fdde507039f27eebe3005e2988f1ecb59f09ef8b52788b65c61a96c523'],
    });
  });
});

describe('P2TR (fixtures 9-11)', () => {
  it('output key is public from creation; key-path spend adds no new key', async () => {
    const t = target('bc1pge0tgdp5c9wmjlq3ge694fne4jterr773u9amv0m4jum2cxa255s3r7k2j');
    expect(t.scriptType).toBe('p2tr');
    const r = await analyze(t, mainnetSource([T.trFund, T.trSpendKeyPath]), { now: FIXED_NOW });
    expect(r.utxos).toHaveLength(1);
    expect(r.utxos[0]).toMatchObject({ txid: T.trSpendKeyPath, vout: 2, state: 'PUBLIC_KEY_IN_OUTPUT', reason: 'P2TR_OUTPUT_KEY' });
    expect(r.utxos[0]!.evidence[0]!.keys).toEqual(['465eb43434c15db97c1146745aa679ac97918fde8f0bddb1fbacb9b5' + '60dd5529']);
    expect(r.revelations.map((x) => x.kind)).toEqual(['TAPROOT_KEY_PATH']);
    expect(r.limitations).toContain('TAPROOT_INTERNAL_KEY_NOT_LINKED');
  });

  it('script-path spend reveals internal key and tapscript leaf keys', async () => {
    const scriptHex = '51205dfc74cb63b0332bc7f24dd472c97a73a6b90b2405a5afe215aca989f23b78e7';
    const r = await analyze(target(addrOf(scriptHex)), mainnetSource([T.trScriptFund, T.trScriptSpend]), { now: FIXED_NOW });
    expect(r.utxos).toHaveLength(0);
    expect(r.summary.label).toBe('NO_UTXOS');
    expect(r.scriptExposure).toBe('KEY_PUBLIC');
    const rev = r.revelations[0]!;
    expect(rev.kind).toBe('TAPROOT_SCRIPT_PATH');
    expect(rev.keys).toEqual([
      '42bd12e5ccca5b830e755b1e9d7104bdf89819276746d7b5d42cb2a227bff08d', // internal key (control block)
      '1504c23e69b05d88addbdb195a62337c6358e5ba9b571986db3e30357831c148',
      '92683f4efdf6e601af7482ec304fa97c7e9f2a27a8843af89adfac04dc701ee3',
      'f8554b1589905bf759d59d18201ba7a38a16e745921037ff9bb1fb6fcf481c10',
    ]);
  });
});

describe('P2SH / P2WSH (fixtures 7-8)', () => {
  it('P2SH-P2WPKH spend: redeemScript and key verified -> PUBLIC_KEY_PREVIOUSLY_REVEALED', async () => {
    // Prevout script derived from the verified redeemScript commitment: OP_HASH160 hash160(redeem) OP_EQUAL.
    const { crypto } = await import('bitcoinjs-lib');
    const redeem = hexToBytes('00142d32dcf292e37522983053aaf41b89894ff7e36b');
    const script = 'a914' + Buffer.from(crypto.hash160(redeem)).toString('hex') + '87';
    const src = mainnetSource([T.nestedWpkhSpend], {
      knownPrevouts: { '612744585a91e927593989d04c4e9410f2e0c27a6cabdfb33c68b4a1ea54adb3:1': { scriptPubKey: script, valueSat: null } },
    });
    const r = await evalWithSyntheticUtxo(target(addrOf(script)), src);
    expect(r.utxos[0]).toMatchObject({ state: 'PUBLIC_KEY_PREVIOUSLY_REVEALED' });
    expect(r.utxos[0]!.evidence[0]).toMatchObject({
      location: 'witness (P2SH-P2WPKH)',
      keys: ['034230b7878e51b69102275350e6178a62970466c97243aba40e06352919829f3c'],
      hashVerified: true,
    });
  });

  it('P2WSH 2-of-2 multisig spend: witnessScript (sha256 verified) with keys -> SCRIPT_REVEALED_KEYS', async () => {
    const { crypto } = await import('bitcoinjs-lib');
    const ws = hexToBytes(
      '522102df6bdb13e4d173555b43464a8bbf1b4a8e04ac08b354afe5a08fed9bf432893621035d547b4f934ae51e9bdf045b386982b16ce28959dc228686a6dd2533a2ec6a3752ae',
    );
    const script = '0020' + Buffer.from(crypto.sha256(ws)).toString('hex');
    const src = mainnetSource([T.p2wshMultisigSpend], {
      knownPrevouts: { 'eec50379d3a4981982c09f85995144b03167723c5f146071c600565938c592a6:0': { scriptPubKey: script, valueSat: null } },
    });
    const r = await evalWithSyntheticUtxo(target(addrOf(script)), src);
    expect(r.utxos[0]).toMatchObject({ state: 'SCRIPT_REVEALED_KEYS', reason: 'SCRIPT_WITH_KEYS_REVEALED_IN_SPEND' });
    expect(r.utxos[0]!.evidence[0]!.keys).toEqual([
      '02df6bdb13e4d173555b43464a8bbf1b4a8e04ac08b354afe5a08fed9bf4328936',
      '035d547b4f934ae51e9bdf045b386982b16ce28959dc228686a6dd2533a2ec6a37',
    ]);
  });

  it('P2WSH never spent -> UNKNOWN_OR_PARTIAL (script not revealed)', async () => {
    const t = target(addrOf('0020' + '11'.repeat(32)));
    const r = evaluate({ target: t, activity: { txs: [], complete: true }, utxos: [SYNTH_UTXO], tipHeight: 1, dataSource: { id: 'x', name: 'x', explorerUrl: 'https://x' }, analyzedAt: FIXED_NOW() });
    expect(r.utxos[0]).toMatchObject({ state: 'UNKNOWN_OR_PARTIAL', reason: 'SCRIPT_NOT_REVEALED' });
    expect(r.scriptExposure).toBe('UNKNOWN');
  });

  it('a revealed script whose hash does NOT match is ignored (no false classification)', async () => {
    const t = target(addrOf('0020' + '11'.repeat(32)));
    const r = evaluate({
      target: t,
      activity: {
        complete: true,
        txs: [{
          txid: 'cd'.repeat(32),
          status: { confirmed: true, blockHeight: 1 },
          outputs: [],
          inputs: [{ prevTxid: 'ef'.repeat(32), prevVout: 0, coinbase: false, prevScriptPubKey: t.scriptPubKey, prevValueSat: 1, scriptSig: '',
            witness: ['', '5121' + '02' + 'aa'.repeat(32) + '51ae'] }],
        }],
      },
      utxos: [SYNTH_UTXO], tipHeight: 1, dataSource: { id: 'x', name: 'x', explorerUrl: 'https://x' }, analyzedAt: FIXED_NOW(),
    });
    expect(r.revelations).toHaveLength(0);
    expect(r.utxos[0]!.state).toBe('UNKNOWN_OR_PARTIAL');
  });
});
