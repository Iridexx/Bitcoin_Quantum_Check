# ADR 0001 — Stack: TypeScript, Vite, React, bitcoinjs-lib

- Status: accepted (2026-12-05)

## Context
We need a working, expandable product fast. Analysis must run in the browser now (no backend) and on a Node backend later.

## Decision
- TypeScript everywhere (strict). Versions verified on npm on 2026-12-05: TypeScript 7.0, Vite 8.4, React 19.3, Vitest 5.1, bitcoinjs-lib 7.0.5 (actively maintained, last publish 2026-10).
- `src/core` is a pure TS package: type-checked with `lib: ES2022` only, no DOM and no Node types (`tsconfig.core.json`), plus a tiny declaration of the web-standard globals it may use (`fetch`, `AbortSignal`, timers). Any `window`/`document`/`Buffer` use there is a compile error.
- bitcoinjs-lib for script decompile, address decoding (base58check, bech32/bech32m) and hashes. No ECC library is needed: we never derive or verify keys mathematically, we compare hash commitments.
- Static SPA with hash routing (no server rewrites, no addresses in URLs).
- Next.js (suggested in v0.2 spec) rejected for now: SSR adds a server we explicitly do not want in the beta.

## Consequences
- The same core can be imported by a Worker/Node service (if a backend is ever needed) unchanged.
- Bundle ~108 KB gzip; the PDF library (jsPDF 4.2) is a separate chunk loaded only when the user downloads a PDF.
