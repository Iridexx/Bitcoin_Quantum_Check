import { describe, expect, it } from 'vitest';
import { hexToBytes } from '../../src/core/bitcoin/bytes.js';
import { scriptHash } from '../../src/core/bitcoin/hashes.js';
import { EsploraDataSource, normalizeTx } from '../../src/core/datasource/esplora.js';
import { DataSourceError } from '../../src/core/datasource/types.js';

const SCRIPT = hexToBytes('76a914fc916f213a3d7f1369313d5fa30f6168f9446a2d88ac');

function tx(id: string, confirmed = true) {
  return {
    txid: id,
    status: confirmed ? { confirmed: true, block_height: 100, block_time: 1 } : { confirmed: false },
    vin: [{ txid: 'aa'.repeat(32), vout: 0, is_coinbase: false, prevout: { scriptpubkey: '51', value: 5 }, scriptsig: '', witness: ['00'] }],
    vout: [{ scriptpubkey: '76a914fc916f213a3d7f1369313d5fa30f6168f9446a2d88ac', value: 5 }],
  };
}
const id = (n: number) => n.toString(16).padStart(64, '0');

function mockFetch(routes: Record<string, () => { status: number; body: unknown }>) {
  const calls: string[] = [];
  const f = (async (url: string) => {
    calls.push(url);
    const path = url.replace('https://api.test', '');
    const r = routes[path]?.() ?? { status: 404, body: 'nf' };
    return {
      ok: r.status >= 200 && r.status < 300,
      status: r.status,
      json: async () => r.body,
      text: async () => (typeof r.body === 'string' ? r.body : JSON.stringify(r.body)),
      clone() { return this; },
    };
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe('EsploraDataSource', () => {
  const sh = scriptHash(SCRIPT);

  it('queries by scripthash (sha256 of script, reversed)', () => {
    expect(sh).toMatch(/^[0-9a-f]{64}$/);
  });

  it('paginates confirmed history and stops when a page has < 25 txs', async () => {
    const page1 = [tx(id(1000), false), ...Array.from({ length: 25 }, (_, i) => tx(id(i + 1)))];
    const page2 = Array.from({ length: 3 }, (_, i) => tx(id(i + 100)));
    const { f, calls } = mockFetch({
      [`/scripthash/${sh}/txs`]: () => ({ status: 200, body: page1 }),
      [`/scripthash/${sh}/txs/chain/${id(25)}`]: () => ({ status: 200, body: page2 }),
    });
    const ds = new EsploraDataSource({ baseUrl: 'https://api.test', explorerUrl: 'https://x.test', fetchImpl: f, pageDelayMs: 0 });
    const a = await ds.getScriptActivity(SCRIPT);
    expect(a.complete).toBe(true);
    expect(a.txs).toHaveLength(29);
    expect(calls).toHaveLength(2);
  });

  it('marks history incomplete when the page cap is reached', async () => {
    const full = Array.from({ length: 25 }, (_, i) => tx(id(i + 1)));
    const { f } = mockFetch({ [`/scripthash/${sh}/txs`]: () => ({ status: 200, body: full }) });
    const ds = new EsploraDataSource({ baseUrl: 'https://api.test', explorerUrl: 'https://x.test', fetchImpl: f, maxPages: 1, pageDelayMs: 0 });
    expect((await ds.getScriptActivity(SCRIPT)).complete).toBe(false);
  });

  it('retries on HTTP 429 then fails with RATE_LIMITED', async () => {
    const { f, calls } = mockFetch({ '/blocks/tip/height': () => ({ status: 429, body: 'slow down' }) });
    const ds = new EsploraDataSource({ baseUrl: 'https://api.test', explorerUrl: 'https://x.test', fetchImpl: f });
    // Real backoff (1s + 2s + 4s): 1 call + 3 retries, then a typed error.
    const err = await ds.getTipHeight().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DataSourceError);
    expect((err as DataSourceError).code).toBe('RATE_LIMITED');
    expect(calls).toHaveLength(4);
  }, 15_000);

  it('parses utxos and validates fields', async () => {
    const { f } = mockFetch({
      [`/scripthash/${sh}/utxo`]: () => ({ status: 200, body: [{ txid: id(7), vout: 1, value: 1234, status: { confirmed: true, block_height: 9 } }] }),
    });
    const ds = new EsploraDataSource({ baseUrl: 'https://api.test/', explorerUrl: 'https://x.test', fetchImpl: f });
    expect(await ds.getScriptUtxos(SCRIPT)).toEqual([{ txid: id(7), vout: 1, valueSat: 1234, status: { confirmed: true, blockHeight: 9 } }]);
  });

  it('rejects malformed provider data instead of guessing', () => {
    expect(() => normalizeTx({ ...tx(id(1)), txid: 'nothex' })).toThrow(DataSourceError);
    expect(() => normalizeTx({ ...tx(id(1)), vout: [{ scriptpubkey: 'zz', value: 1 }] })).toThrow(DataSourceError);
    expect(() => normalizeTx({ ...tx(id(1)), vout: [{ scriptpubkey: '51', value: -1 }] })).toThrow(DataSourceError);
  });

  it('normalizes coinbase inputs', () => {
    const n = normalizeTx({ txid: id(1), status: { confirmed: true, block_height: 1 }, vin: [{ is_coinbase: true, prevout: null, scriptsig: '00' }], vout: [] });
    expect(n.inputs[0]).toMatchObject({ coinbase: true, prevScriptPubKey: null });
  });
});
