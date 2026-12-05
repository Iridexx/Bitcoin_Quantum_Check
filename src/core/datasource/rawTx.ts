import { Transaction } from 'bitcoinjs-lib';
import { bytesToHex } from '../bitcoin/bytes.js';
import type { DataSourceInfo, NormalizedTx, ScriptActivity, TxStatus, UtxoRef } from '../model.js';
import type { ChainDataSource } from './types.js';

export interface RawTxRecord {
  hex: string;
  status: TxStatus;
}

export interface KnownPrevout {
  scriptPubKey: string;
  valueSat: number | null;
}

/**
 * Decode a raw transaction and check that its hash matches the expected txid.
 * This is what makes fixtures (and, later, data from an untrusted provider)
 * verifiable: the bytes cannot be altered without changing the txid.
 */
export function decodeRawTx(hex: string, expectedTxid?: string): Transaction {
  const tx = Transaction.fromHex(hex);
  const id = tx.getId();
  if (expectedTxid && id !== expectedTxid) throw new Error(`txid mismatch: expected ${expectedTxid}, got ${id}`);
  return tx;
}

/**
 * A closed-world data source over a fixed set of raw transactions.
 * Used for offline tests today; the same normalization is what a Bitcoin Core
 * (getrawtransaction) adapter will need later.
 *
 * Prevouts are resolved from transactions in the set, or from `knownPrevouts`
 * (keyed "txid:vout"), e.g. when a prevout script is derivable from a verified
 * hash commitment. Unresolvable prevouts stay null and are ignored by the engine.
 */
export class RawTxDataSource implements ChainDataSource {
  readonly info: DataSourceInfo;
  private readonly txs: NormalizedTx[];

  constructor(
    records: RawTxRecord[],
    private readonly tipHeight: number,
    knownPrevouts: Record<string, KnownPrevout> = {},
    info: DataSourceInfo = { id: 'raw-fixture', name: 'Raw transaction fixture', explorerUrl: 'https://mempool.space' },
  ) {
    this.info = info;
    const decoded = records.map((r) => ({ tx: decodeRawTx(r.hex), status: r.status }));
    const outputs = new Map<string, KnownPrevout>(Object.entries(knownPrevouts));
    for (const { tx } of decoded) {
      tx.outs.forEach((o, i) => outputs.set(`${tx.getId()}:${i}`, { scriptPubKey: bytesToHex(o.script), valueSat: Number(o.value) }));
    }
    this.txs = decoded.map(({ tx, status }) => ({
      txid: tx.getId(),
      status,
      inputs: tx.ins.map((inp) => {
        const prevTxid = bytesToHex(Uint8Array.from(inp.hash).reverse());
        const coinbase = /^0+$/.test(prevTxid) && inp.index === 0xffffffff;
        const prev = outputs.get(`${prevTxid}:${inp.index}`);
        return {
          prevTxid,
          prevVout: inp.index,
          coinbase,
          prevScriptPubKey: coinbase ? null : (prev?.scriptPubKey ?? null),
          prevValueSat: coinbase ? null : (prev?.valueSat ?? null),
          scriptSig: bytesToHex(inp.script),
          witness: inp.witness.map(bytesToHex),
        };
      }),
      outputs: tx.outs.map((o) => ({ scriptPubKey: bytesToHex(o.script), valueSat: Number(o.value) })),
    }));
  }

  async getTipHeight(): Promise<number> {
    return this.tipHeight;
  }

  async getScriptActivity(scriptPubKey: Uint8Array): Promise<ScriptActivity> {
    const s = bytesToHex(scriptPubKey);
    return {
      txs: this.txs.filter((t) => t.outputs.some((o) => o.scriptPubKey === s) || t.inputs.some((i) => i.prevScriptPubKey === s)),
      complete: true,
    };
  }

  async getScriptUtxos(scriptPubKey: Uint8Array): Promise<UtxoRef[]> {
    const s = bytesToHex(scriptPubKey);
    const spent = new Set(this.txs.flatMap((t) => t.inputs.map((i) => `${i.prevTxid}:${i.prevVout}`)));
    const out: UtxoRef[] = [];
    for (const t of this.txs) {
      t.outputs.forEach((o, vout) => {
        if (o.scriptPubKey === s && !spent.has(`${t.txid}:${vout}`)) {
          out.push({ txid: t.txid, vout, valueSat: o.valueSat, status: t.status });
        }
      });
    }
    return out;
  }
}
