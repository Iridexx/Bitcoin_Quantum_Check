import { bytesToHex } from '../bitcoin/bytes.js';
import { scriptHash } from '../bitcoin/hashes.js';
import type { DataSourceInfo, NormalizedTx, ScriptActivity, TxStatus, UtxoRef } from '../model.js';
import { DataSourceError, type ChainDataSource } from './types.js';

export interface EsploraOptions {
  /** API base, e.g. https://mempool.space/api (no trailing slash). */
  baseUrl: string;
  /** Explorer base for human links, e.g. https://mempool.space */
  explorerUrl: string;
  name?: string;
  /** Max confirmed-history pages (25 tx each). Beyond this the result is marked incomplete. */
  maxPages?: number;
  fetchImpl?: typeof fetch;
  /** Pause between paginated requests, to stay polite with public rate limits. */
  pageDelayMs?: number;
}

const HEX = /^[0-9a-f]*$/;
const TXID = /^[0-9a-f]{64}$/;

/**
 * Esplora REST adapter (mempool.space, blockstream.info, self-hosted electrs/mempool).
 * Queries by *scripthash*, so any script works (including P2PK, which has no address).
 * Responses are validated field by field before use.
 */
export class EsploraDataSource implements ChainDataSource {
  readonly info: DataSourceInfo;
  private readonly base: string;
  private readonly maxPages: number;
  private readonly fetchImpl: typeof fetch;
  private readonly pageDelayMs: number;

  constructor(opts: EsploraOptions) {
    this.base = opts.baseUrl.replace(/\/+$/, '');
    this.maxPages = opts.maxPages ?? 40;
    this.fetchImpl = opts.fetchImpl ?? ((input, init) => fetch(input, init));
    this.pageDelayMs = opts.pageDelayMs ?? 150;
    this.info = { id: 'esplora', name: opts.name ?? 'Esplora', explorerUrl: opts.explorerUrl.replace(/\/+$/, '') };
  }

  async getTipHeight(signal?: AbortSignal): Promise<number> {
    const text = await this.get('/blocks/tip/height', signal, 'text');
    const n = Number(text);
    if (!Number.isInteger(n) || n < 0) throw new DataSourceError('BAD_RESPONSE', 'tip height');
    return n;
  }

  async getScriptActivity(scriptPubKey: Uint8Array, signal?: AbortSignal): Promise<ScriptActivity> {
    const sh = scriptHash(scriptPubKey);
    const first = await this.get(`/scripthash/${sh}/txs`, signal);
    const txs = asArray(first).map(normalizeTx);
    let confirmed = txs.filter((t) => t.status.confirmed);
    // First page: up to 50 mempool txs + 25 confirmed. Then 25 confirmed per page.
    let lastPageSize = confirmed.length;
    let pages = 1;
    while (lastPageSize >= 25) {
      if (pages >= this.maxPages) return { txs, complete: false };
      const last = confirmed[confirmed.length - 1]!.txid;
      await sleep(this.pageDelayMs, signal);
      const page = asArray(await this.get(`/scripthash/${sh}/txs/chain/${last}`, signal)).map(normalizeTx);
      txs.push(...page);
      confirmed = page;
      lastPageSize = page.length;
      pages++;
    }
    return { txs, complete: true };
  }

  async getScriptUtxos(scriptPubKey: Uint8Array, signal?: AbortSignal): Promise<UtxoRef[]> {
    const sh = scriptHash(scriptPubKey);
    return asArray(await this.get(`/scripthash/${sh}/utxo`, signal)).map((u) => {
      const o = asObject(u);
      return {
        txid: txid(o.txid),
        vout: uint(o.vout),
        valueSat: uint(o.value),
        status: normalizeStatus(o.status),
      };
    });
  }

  private async get(path: string, signal: AbortSignal | undefined, as: 'json' | 'text' = 'json'): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await this.fetchImpl(this.base + path, {
          signal: signal ?? null,
          headers: { Accept: as === 'json' ? 'application/json' : 'text/plain' },
          referrerPolicy: 'no-referrer',
          credentials: 'omit',
          cache: 'no-store',
        });
      } catch (e) {
        if (signal?.aborted) throw new DataSourceError('ABORTED', 'aborted');
        throw new DataSourceError('NETWORK', e instanceof Error ? e.message : 'network error');
      }
      if (res.status === 429 && attempt < 3) {
        await sleep(1000 * 2 ** attempt, signal);
        continue;
      }
      if (res.status === 429) throw new DataSourceError('RATE_LIMITED', 'rate limited');
      if (res.status === 400 && /too many/i.test(await res.clone().text().catch(() => ''))) {
        throw new DataSourceError('TOO_MANY_TXS', 'history too large for provider');
      }
      if (!res.ok) throw new DataSourceError('BAD_RESPONSE', `HTTP ${res.status}`);
      try {
        return as === 'json' ? await res.json() : await res.text();
      } catch {
        throw new DataSourceError('BAD_RESPONSE', 'unparseable body');
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Strict response validation
// ---------------------------------------------------------------------------

function bad(what: string): never {
  throw new DataSourceError('BAD_RESPONSE', `invalid field: ${what}`);
}
function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : bad('array');
}
function asObject(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : bad('object');
}
function hex(v: unknown, what: string): string {
  return typeof v === 'string' && HEX.test(v) && v.length % 2 === 0 ? v : bad(what);
}
function txid(v: unknown): string {
  return typeof v === 'string' && TXID.test(v) ? v : bad('txid');
}
function uint(v: unknown): number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : bad('uint');
}

function normalizeStatus(v: unknown): TxStatus {
  const s = asObject(v);
  if (typeof s.confirmed !== 'boolean') bad('status.confirmed');
  if (!s.confirmed) return { confirmed: false };
  return {
    confirmed: true,
    blockHeight: uint(s.block_height),
    ...(s.block_time !== undefined ? { blockTime: uint(s.block_time) } : {}),
  };
}

export function normalizeTx(v: unknown): NormalizedTx {
  const t = asObject(v);
  return {
    txid: txid(t.txid),
    status: normalizeStatus(t.status),
    inputs: asArray(t.vin).map((iv) => {
      const i = asObject(iv);
      const coinbase = i.is_coinbase === true;
      const prev = i.prevout == null ? null : asObject(i.prevout);
      return {
        prevTxid: coinbase ? bytesToHex(new Uint8Array(32)) : txid(i.txid),
        prevVout: coinbase ? 0xffffffff : uint(i.vout),
        coinbase,
        prevScriptPubKey: prev ? hex(prev.scriptpubkey, 'prevout.scriptpubkey') : null,
        prevValueSat: prev ? uint(prev.value) : null,
        scriptSig: i.scriptsig === undefined ? '' : hex(i.scriptsig, 'scriptsig'),
        witness: i.witness === undefined ? [] : asArray(i.witness).map((w) => hex(w, 'witness')),
      };
    }),
    outputs: asArray(t.vout).map((ov) => {
      const o = asObject(ov);
      return { scriptPubKey: hex(o.scriptpubkey, 'scriptpubkey'), valueSat: uint(o.value) };
    }),
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DataSourceError('ABORTED', 'aborted'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DataSourceError('ABORTED', 'aborted'));
    });
  });
}
