# Classification matrix — rules version `2026-12-05.1`

Source of truth in code: `src/core/engine/analyze.ts` (`classifyUtxo`) and `src/core/engine/spend.ts`. Tests: `tests/core/engine.*.test.ts`.

| Script type (by bytes) | Condition | UTXO state | Reason code | Fixture |
|---|---|---|---|---|
| P2PK `<33/65-byte key> OP_CHECKSIG` | always | PUBLIC_KEY_IN_OUTPUT | P2PK_KEY_IN_SCRIPT | mainnet: block 9 / 170 |
| P2TR `OP_1 <32>` | always (output key public) | PUBLIC_KEY_IN_OUTPUT | P2TR_OUTPUT_KEY | mainnet: bc1pge0tg… |
| P2TR | script-path spend seen | (same) + evidence: internal key + tapscript keys | — | mainnet: e0e14bd9… |
| Bare multisig | always | PUBLIC_KEY_IN_OUTPUT | BARE_MULTISIG_KEYS_IN_SCRIPT | synthetic |
| P2PKH / P2WPKH | confirmed spend of same script, key hash160 matches | PUBLIC_KEY_PREVIOUSLY_REVEALED | KEY_REVEALED_IN_SPEND | mainnet: Hal 1Q2TW…, bc1qv7m6… |
| P2PKH / P2WPKH | key only in unconfirmed spend | TEMPORARY_MEMPOOL_EXPOSURE | KEY_REVEALED_IN_UNCONFIRMED_SPEND | mainnet (status simulated) |
| P2PKH / P2WPKH | no revelation, history complete | HASH_ONLY_NOT_YET_REVEALED | NO_REVELATION_FOUND | mainnet |
| P2PKH / P2WPKH | no revelation, history incomplete | UNKNOWN_OR_PARTIAL | HISTORY_INCOMPLETE | mainnet (flag simulated) |
| P2SH → P2WPKH (nested) | confirmed spend, redeem + key verified | PUBLIC_KEY_PREVIOUSLY_REVEALED | KEY_REVEALED_IN_SPEND | mainnet: 7fc4180c… |
| P2SH / P2WSH | confirmed spend, revealed script (hash verified) contains keys | SCRIPT_REVEALED_KEYS | SCRIPT_WITH_KEYS_REVEALED_IN_SPEND | mainnet: ef11163f… (P2WSH 2-of-2); synthetic P2SH multisig |
| P2SH / P2WSH | revealed only in mempool, with keys | TEMPORARY_MEMPOOL_EXPOSURE | KEY_REVEALED_IN_UNCONFIRMED_SPEND | synthetic |
| P2SH / P2WSH | revealed script without keys | UNKNOWN_OR_PARTIAL | SCRIPT_REVEALED_NO_KEYS | synthetic hashlock |
| P2SH / P2WSH | never spent | UNKNOWN_OR_PARTIAL | SCRIPT_NOT_REVEALED (or HISTORY_INCOMPLETE) | synthetic |
| Witness v1 non-32, v2–v16 (incl. BIP-360 shape) | always | UNKNOWN_OR_PARTIAL | UNSUPPORTED_WITNESS_VERSION | BIP-360 example address |
| P2A `OP_1 <4e73>` | always | UNKNOWN_OR_PARTIAL | ANCHOR_OUTPUT | synthetic |
| Anything else | always | UNKNOWN_OR_PARTIAL | NONSTANDARD_SCRIPT | synthetic |

Any key/script whose hash does **not** match the output is ignored (test: "hash does NOT match").

## Summary label (address level)
Persistent if any UTXO is PUBLIC_KEY_IN_OUTPUT / PUBLIC_KEY_PREVIOUSLY_REVEALED / SCRIPT_REVEALED_KEYS; else Temporary; else Partial; else Not detected; `NO_UTXOS` when empty (the script-level exposure is still shown, since new funds would inherit it).

## Test plan coverage (spec §11)
| # | Case | Status |
|---|---|---|
| 1 | P2PK key in script | ✅ real |
| 2 | P2PKH never spent | ✅ real |
| 3 | P2PKH spent, key in input | ✅ real |
| 4 | P2PKH reused with later UTXO | ✅ real |
| 5 | P2WPKH never spent | ✅ real |
| 6 | P2WPKH spent, key in witness | ✅ real |
| 7 | P2WSH witnessScript with keys | ✅ real |
| 8 | P2SH multisig redeemScript | ✅ synthetic (+ real nested P2SH-P2WPKH); real legacy fixture in 0.2 |
| 9 | P2TR output key | ✅ real |
| 10 | P2TR key path | ✅ real |
| 11 | P2TR script path | ✅ real |
| 12 | Invalid / other network | ✅ |
| 13 | Unknown / non-standard | ✅ synthetic |
| 14 | Unconfirmed tx | ✅ (status simulated on real tx) |
| 15 | Multi-address wallet | ⏳ release 0.4/0.5 |
