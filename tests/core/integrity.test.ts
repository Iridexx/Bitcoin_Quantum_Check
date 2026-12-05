import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { decodeRawTx } from '../../src/core/datasource/rawTx.js';
import { MAINNET } from '../helpers.js';

describe('fixture integrity', () => {
  it('every mainnet fixture hex hashes to its txid', () => {
    for (const [txid, f] of Object.entries(MAINNET.txs)) expect(decodeRawTx(f.hex, txid).getId()).toBe(txid);
  });
});

describe('core purity and privacy rules', () => {
  const root = fileURLToPath(new URL('../../src', import.meta.url));
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
    });

  it('no console.* anywhere in src (addresses must never reach logs)', () => {
    const offenders = files(root).filter((f) => /\bconsole\.(log|info|warn|error|debug)\b/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('src/core imports nothing from the UI layer', () => {
    const offenders = files(join(root, 'core')).filter((f) => /from ['"](react|\.\.\/\.\.\/ui|\.\.\/ui)/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('no analytics / trackers', () => {
    const offenders = files(root).filter((f) => /google-analytics|gtag\(|plausible|posthog|sentry/i.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
