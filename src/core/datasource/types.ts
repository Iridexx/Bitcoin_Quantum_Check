import type { DataSourceInfo, ScriptActivity, UtxoRef } from '../model.js';

/**
 * The only boundary between the analysis engine and blockchain data.
 *
 * Beta: EsploraDataSource (mempool.space, called from the browser).
 * Planned: a backend of ours with a provider, then our own Bitcoin Core node
 * (+ an address/script index such as electrs). Each new source implements this
 * interface and returns the same normalized model; the engine does not change.
 */
export interface ChainDataSource {
  readonly info: DataSourceInfo;
  getTipHeight(signal?: AbortSignal): Promise<number>;
  /** All transactions that fund or spend `scriptPubKey`, with prevouts resolved. */
  getScriptActivity(scriptPubKey: Uint8Array, signal?: AbortSignal): Promise<ScriptActivity>;
  /** Current unspent outputs locked by `scriptPubKey`. */
  getScriptUtxos(scriptPubKey: Uint8Array, signal?: AbortSignal): Promise<UtxoRef[]>;
}

export type DataSourceErrorCode = 'NETWORK' | 'RATE_LIMITED' | 'BAD_RESPONSE' | 'ABORTED' | 'TOO_MANY_TXS';

export class DataSourceError extends Error {
  constructor(
    readonly code: DataSourceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'DataSourceError';
  }
}
