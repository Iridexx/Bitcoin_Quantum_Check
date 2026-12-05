# ADR 0002 — Data source adapter (browser + mempool.space now, own backend and node later)

- Status: accepted (2026-12-05)

## Context
Beta must ship without infrastructure. The owner wants to move later to (1) our own backend with a provider, then (2) our own Bitcoin Core node, without rewriting the engine.

## Decision
- The engine depends only on `ChainDataSource` (`src/core/datasource/types.ts`):
  `getTipHeight`, `getScriptActivity(script)` (all txs funding/spending the script, prevouts resolved, `complete` flag), `getScriptUtxos(script)`.
- Adapters return a normalized model (`NormalizedTx`), never provider JSON.
- Beta adapter: `EsploraDataSource`, querying by **scripthash** (sha256 of scriptPubKey, reversed). Works with mempool.space, blockstream.info and self-hosted Esplora/electrs. Responses are validated field by field; invalid data aborts the analysis.
- `RawTxDataSource` builds the same model from raw transactions verified against their txid. It powers the offline tests and is the starting point for a Bitcoin Core / Electrum adapter.
- Pagination cap (40 pages ≈ 1000 confirmed txs): beyond it `complete=false` and the engine downgrades "not revealed" to "partial".

## Consequences
- Provider sees the user IP and queried scripts: disclosed on the Privacy page; recommend Tor/VPN; fixed structurally by release 0.2 ("use my own server") and 0.3 (project node at the owner's home behind Cloudflare Tunnel, mempool.space as fallback). xpub/descriptor analysis is only ever enabled on those two sources.
- Switching source = constructing a different adapter in `AnalyzePage` (or from config), plus a CSP `connect-src` update.
