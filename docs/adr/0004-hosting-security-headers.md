# ADR 0004 — Hosting on Cloudflare Pages with strict security headers

- Status: accepted (2026-12-05)

## Decision
- Static build (`dist/`) on Cloudflare Pages free tier; custom domain later.
- `public/_headers`: CSP `default-src 'none'`, scripts/styles only from self, `connect-src https://mempool.space` only, `img-src 'self' data:` (QR codes), `frame-ancestors 'none'`, `form-action 'none'`, `base-uri 'none'`; `Referrer-Policy: no-referrer`; HSTS; `X-Content-Type-Options`; restrictive `Permissions-Policy`. Verified: the production `index.html` contains no inline script.
- No analytics, no cookies, no third-party fonts or CDNs.

## Consequences
- Changing `VITE_ESPLORA_API_URL` requires updating `connect-src`.
