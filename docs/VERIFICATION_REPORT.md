# Classification verification report — 2026-12-05 (rules 2026-12-05.1)

Command: `npm test` → **7 files, 53 tests, all passing** (Node 22, Vitest 5.1).

Real mainnet data: 13 transactions in `tests/fixtures/mainnet/txs.json`, fetched from mempool.space and verified by the test suite against their txid (double SHA-256). Block heights are informational.

| Fixture | Real txs | Expected | Result |
|---|---|---|---|
| P2PK, block 9 coinbase key | 0437cd7f…, f4184fc5… | PUBLIC_KEY_IN_OUTPUT | ✅ |
| P2PKH reused (1Q2TWHE3…) | b9f114e7…, 9b606814…, 6f2378ed…, 878e38eb… | PUBLIC_KEY_PREVIOUSLY_REVEALED, evidence 6f2378ed vin 1, hash160 verified | ✅ |
| P2PKH never spent (closed world) | 878e38eb… | HASH_ONLY_NOT_YET_REVEALED | ✅ |
| P2PKH mempool spend (status simulated) | as above | TEMPORARY_MEMPOOL_EXPOSURE | ✅ |
| P2PKH incomplete history (flag simulated) | 878e38eb… | UNKNOWN_OR_PARTIAL | ✅ |
| P2WPKH never spent / spent + change (bc1qv7m6…) | 9a763a9e…, 36177e58… | HASH_ONLY / PREVIOUSLY_REVEALED (witness) | ✅ |
| P2TR key path (bc1pge0tg…) | bee63752…, 878e38eb… | PUBLIC_KEY_IN_OUTPUT + key-path evidence | ✅ |
| P2TR script path | 8592b9d3…, e0e14bd9… | internal key + 3 tapscript keys revealed | ✅ |
| P2SH-P2WPKH | 7fc4180c… | PREVIOUSLY_REVEALED (nested witness) | ✅ |
| P2WSH 2-of-2 | ef11163f… vin 3 | SCRIPT_REVEALED_KEYS (2 keys) | ✅ |

Synthetic (clearly labeled, no private keys): legacy P2SH multisig (spent/never/mempool), hashlock script without keys, bare multisig, BIP-360 v2 address, P2A, non-standard, wrong-hash rejection.

Also verified: input parsing (all types, testnet, mixed case, bad checksum, secrets, xpub, descriptors), Esplora adapter (pagination, page cap → incomplete, 429 retry, malformed data rejected), no `console.*`/analytics in `src`, core does not import UI.

Manual end-to-end check (headless Chrome against a local Esplora mock serving the real fixtures): analysis of `1Q2TWHE3GMdB6BZKafqwxXtWAWgFt5Jvm3` renders "Esposizione persistente rilevata" with evidence; language switch works; a seed phrase is refused and the field is cleared; an xpub is refused with the privacy explanation and the field is cleared; the PDF report downloads and renders (1 page, IT); no console errors.

PDF report: built for IT and EN from the real reused-P2PKH fixture; tests check it contains the summary, address, evidence txid and rules version.
