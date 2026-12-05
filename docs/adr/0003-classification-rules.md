# ADR 0003 — Classification rules

- Status: accepted (2026-12-05), rules version `2026-12-05.1`

## Decision
- Classify each UTXO separately from the actual scriptPubKey bytes (Bitcoin Core Solver templates), never the address prefix.
- A key/script found in a spend is accepted only when its hash matches the output commitment (hash160 for P2PKH/P2WPKH/P2SH, sha256 for P2WSH, nested program for P2SH-P2WPKH/P2WSH).
- Single-address scope means all UTXOs share one script, so a confirmed revelation from any spend applies to all current UTXOs of that script.
- Unconfirmed revelations produce `TEMPORARY_MEMPOOL_EXPOSURE`, never a persistent state.
- Never-spent P2SH/P2WSH: `UNKNOWN_OR_PARTIAL` (`SCRIPT_NOT_REVEALED`), since the script content is unknown.
- Incomplete history: absence of evidence is not evidence; `HASH_ONLY_NOT_YET_REVEALED` requires `complete=true`.
- Witness v2+ (incl. BIP-360 P2MR draft shape), P2A anchors, non-standard: `UNKNOWN_OR_PARTIAL`.
- Wording: never "safe", "immune", "hackable", "compromised".

Full matrix: [CLASSIFICATION_MATRIX.md](../CLASSIFICATION_MATRIX.md). Any change: update matrix, tests and `RULES_VERSION` together.
