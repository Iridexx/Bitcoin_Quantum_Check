# JSON report schema (v1)

Produced by `toJsonReport()` (`src/core/report/json.ts`). Fields are the `AnalysisResult` type in `src/core/model.ts` plus `tool`, `disclaimer`, `$schema`. Key fields: `schemaVersion`, `engineVersion`, `rulesVersion`, `analyzedAt`, `tipHeight`, `dataSource`, `target` (address/pubkey, scriptPubKey, scriptType), `complete`, `scriptExposure`, `summary`, `utxos[]` (txid, vout, valueSat, state, reason, evidence[]), `revelations[]`, `history`, `limitations[]`. Contains only public data.
