import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RawTxDataSource, type KnownPrevout } from '../src/core/datasource/rawTx.js';

interface FixtureFile {
  txs: Record<string, { blockHeight: number; hex: string }>;
}

export const MAINNET: FixtureFile = JSON.parse(
  readFileSync(fileURLToPath(new URL('./fixtures/mainnet/txs.json', import.meta.url)), 'utf8'),
);

export const FIXED_NOW = () => new Date('2026-12-05T00:00:00Z');

/**
 * Closed-world source over real mainnet txs. `unconfirmed` lists txids to
 * present as mempool transactions (to exercise temporary-exposure rules).
 */
export function mainnetSource(
  txids: string[],
  opts: { unconfirmed?: string[]; knownPrevouts?: Record<string, KnownPrevout> } = {},
): RawTxDataSource {
  const records = txids.map((id) => {
    const f = MAINNET.txs[id];
    if (!f) throw new Error(`fixture missing: ${id}`);
    const confirmed = !opts.unconfirmed?.includes(id);
    return { hex: f.hex, status: confirmed ? { confirmed: true, blockHeight: f.blockHeight } : { confirmed: false } };
  });
  return new RawTxDataSource(records, 978900, opts.knownPrevouts);
}
