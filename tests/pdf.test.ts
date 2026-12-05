import { describe, expect, it } from 'vitest';
import { analyze } from '../src/core/engine/analyze';
import { parseInput } from '../src/core/input/parseInput';
import { en } from '../src/i18n/en';
import { it as itDict } from '../src/i18n/it';
import { buildPdfReport, latin1, pdfFileName } from '../src/pdf/report';
import { FIXED_NOW, mainnetSource } from './helpers';

const HAL = '1Q2TWHE3GMdB6BZKafqwxXtWAWgFt5Jvm3';
const TXS = [
  'b9f114e72fa39bd443fe40e0d55354cd7d2b6e9c5dd5afa819cd80c9b6681973',
  '6f2378ed02a4222828ead8fb65b8b1ae051dbdecc59d2f1d4c786ca3065630a9',
  '878e38eba33c3fd8823bb088b5d78fddd0dccb14947f1e2a307580c9d11773b6',
];

async function result() {
  const p = parseInput(HAL);
  if (!p.ok) throw new Error('fixture');
  return analyze(p.target, mainnetSource(TXS), { now: FIXED_NOW });
}

describe('PDF report', () => {
  it.each([
    ['it', itDict, 'Esposizione persistente rilevata'],
    ['en', en, 'Persistent exposure detected'],
  ] as const)('builds a valid %s PDF containing summary, address and evidence txid', async (lang, dict, summary) => {
    const r = await result();
    const doc = buildPdfReport(r, dict, lang);
    const raw = doc.output(); // uncompressed text streams by default
    expect(raw.startsWith('%PDF-')).toBe(true);
    expect(raw).toContain(summary);
    expect(raw).toContain(HAL);
    expect(raw).toContain(TXS[1]); // spend that revealed the key
    expect(raw).toContain(r.rulesVersion);
    expect(raw).toContain(r.dataSource.name); // where the data came from + privacy section
    expect(raw).toContain(lang === 'it' ? 'Tor' : 'Tor');
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it('file name carries the date and never the address', async () => {
    const r = await result();
    expect(pdfFileName(r)).toBe('btc-quantum-check-report-2026-12-05.pdf');
  });

  it('normalizes typographic characters to Latin-1', () => {
    expect(latin1('1… → “x” — è ✓')).toBe('1... -> "x" - è ');
  });
});
