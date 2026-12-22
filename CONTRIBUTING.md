# Contributing

1. Read `docs/PROJECT_PLAN.md` (Part I) and `docs/CLASSIFICATION_MATRIX.md`.
2. Branch from `main`, open a Pull Request. CI must pass: `npm run typecheck`, `npm test`, `npm run build`.
3. Rule changes: update the matrix, tests (real fixture preferred: `npm run fixture:capture -- <txid>`), and `RULES_VERSION` in `src/core/model.ts`, in the same PR.
4. `src/core` must stay pure TypeScript (no DOM, no Node APIs) so it can run on a backend.
5. Never log addresses, xpubs or descriptors. No analytics. No signing or custody code. Never invent blockchain data.
6. Every user-facing string goes in both `src/i18n/it.ts` and `src/i18n/en.ts` (the compiler enforces matching keys).
