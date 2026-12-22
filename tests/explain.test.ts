import { describe, expect, it } from 'vitest';
import { analyze, evaluate } from '../src/core/engine/analyze';
import { parseInput } from '../src/core/input/parseInput';
import type { AnalysisResult } from '../src/core/model';
import { en } from '../src/i18n/en';
import { it as itDict } from '../src/i18n/it';
import { explainKeys } from '../src/ui/explain';
import { FIXED_NOW, mainnetSource } from './helpers';

const HAL = '1Q2TWHE3GMdB6BZKafqwxXtWAWgFt5Jvm3';
const FUND = '878e38eba33c3fd8823bb088b5d78fddd0dccb14947f1e2a307580c9d11773b6';
const SPEND = '6f2378ed02a4222828ead8fb65b8b1ae051dbdecc59d2f1d4c786ca3065630a9';
const PREV = 'b9f114e72fa39bd443fe40e0d55354cd7d2b6e9c5dd5afa819cd80c9b6681973';

async function run(input: string, txids: string[]): Promise<AnalysisResult> {
  const p = parseInput(input);
  if (!p.ok) throw new Error('fixture');
  return analyze(p.target, mainnetSource(txids), { now: FIXED_NOW });
}

describe('plain-language explanation selection', () => {
  it('reused address with revealed key -> reuse explanation', async () => {
    expect(explainKeys(await run(HAL, [PREV, SPEND, FUND]))).toEqual(['KEY_REVEALED_BY_REUSE']);
  });
  it('hash-only address -> hash-only explanation', async () => {
    expect(explainKeys(await run(HAL, [FUND]))).toEqual(['HASH_ONLY']);
  });
  it('taproot -> taproot explanation', async () => {
    expect(explainKeys(await run('bc1pge0tgdp5c9wmjlq3ge694fne4jterr773u9amv0m4jum2cxa255s3r7k2j', [FUND]))).toEqual(['KEY_IN_OUTPUT_TAPROOT']);
  });
  it('empty address whose key was revealed -> warns not to reuse', async () => {
    expect(explainKeys(await run(HAL, [PREV, SPEND]))).toEqual(['EMPTY_KEY_PUBLIC']);
  });
  it('empty, never used -> nothing at risk', () => {
    const p = parseInput(HAL);
    if (!p.ok) throw new Error('fixture');
    const r = evaluate({ target: p.target, activity: { txs: [], complete: true }, utxos: [], tipHeight: 1, dataSource: { id: 'x', name: 'x', explorerUrl: 'https://x' }, analyzedAt: FIXED_NOW() });
    expect(explainKeys(r)).toEqual(['EMPTY_KEY_HIDDEN']);
  });
});

describe('explanation wording rules (spec §5: no absolute verdicts)', () => {
  const banned = /\b(sicuro|sicura|immune|hackerabile|compromesso|compromessa|safe|hackable|compromised)\b/i;
  it.each([['it', itDict], ['en', en]] as const)('%s texts never use banned verdict words and always give an action', (_l, d) => {
    for (const e of Object.values(d.explain)) {
      expect(e.actions.length).toBeGreaterThan(0);
      for (const s of [e.found, e.risk, ...e.actions]) expect(s).not.toMatch(banned);
    }
    expect(d.explainIntro).not.toMatch(banned);
  });
});
