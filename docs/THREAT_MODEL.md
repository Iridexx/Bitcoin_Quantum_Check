# Threat & privacy model (MVP)

| Asset / risk | Threat | Mitigation in 0.1 | Planned |
|---|---|---|---|
| User secrets | User pastes seed/WIF/xprv | Detected and refused client-side, field cleared, never sent | — |
| User privacy (address ↔ IP) | Data provider logs queries | Disclosed on Privacy page; no server of ours; `no-referrer`; recommend Tor/VPN | Own backend (0.8), own node (0.9) |
| User privacy | Analytics / logs | No analytics, no cookies, no `console.*` (enforced by test) | Same rule for backend logs |
| User privacy | Address leaks via URL/history/file names | Hash routing without data; report file name without address | — |
| Correctness | Malicious/buggy provider data | Strict schema validation; key/script accepted only if hash matches the output; abort on bad data | Raw tx + txid verification, cross-provider/own-node checks (0.9) |
| Correctness | Truncated history | `complete=false` → partial results, never "not revealed" | — |
| Integrity of site | XSS / injection / framing | React escaping, strict CSP, `frame-ancestors 'none'`, no inline scripts | SRI for any future external asset (none planned) |
| Donations | Fake/altered address | Address only from owner env vars, validated, hidden if invalid; owner must verify before publishing | Signed address statement |
| Supply chain | Malicious dependency | Few deps (bitcoinjs-lib, react, qrcode), lockfile, `npm audit` in CI | Dependabot / Renovate |
| Misinterpretation | User panics and moves funds | Non-alarmist wording, explicit limits, advice "do not move funds in a hurry" | Full guide (0.6) |
