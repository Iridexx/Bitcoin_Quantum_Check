# Threat & privacy model (MVP)

| Asset / risk | Threat | Mitigation in 0.1 | Planned |
|---|---|---|---|
| User secrets | User pastes seed/WIF/xprv | Detected and refused client-side, field cleared, never sent | — |
| User privacy (address ↔ IP) | Data provider logs queries | Disclosed on Privacy page; no server of ours; `no-referrer`; recommend Tor/VPN | User's own server (0.2), project node behind Cloudflare Tunnel (0.3); xpub analysis never via third parties |
| User privacy | Analytics / logs | No analytics, no cookies, no `console.*` (enforced by test) | Same rule for node/Cloudflare logs (0.3) |
| User privacy | Address leaks via URL/history/file names | Hash routing without data; report file name without address | — |
| Correctness | Malicious/buggy provider data | Strict schema validation; key/script accepted only if hash matches the output; abort on bad data | Cross-checks between project node and public provider (0.3) |
| Correctness | Truncated history | `complete=false` → partial results, never "not revealed" | — |
| Integrity of site | XSS / injection / framing | React escaping, strict CSP, `frame-ancestors 'none'`, no inline scripts | SRI for any future external asset (none planned) |
| Donations | Fake/altered address | Address only from owner env vars, validated, hidden if invalid; owner must verify before publishing | Signed address statement |
| Supply chain | Malicious dependency | Few deps (bitcoinjs-lib, react, qrcode), lockfile, `npm audit` in CI | Dependabot / Renovate |
| Misinterpretation | User panics and moves funds | Non-alarmist wording, explicit limits, advice "do not move funds in a hurry" | Full guide (0.7) |
| Home node (0.3) | Home IP disclosure, inbound attacks, abuse of home bandwidth | Outbound-only Cloudflare Tunnel, read-only Esplora API only, RPC/SSH never public, admin via Tailscale, Cloudflare rate limiting | External scan in acceptance tests |
| xpub privacy | Third party learns all addresses of a user | xpub refused in 0.1 (field cleared, nothing sent) | 0.6: derivation in browser, only via project node or user's server |
