import type { AnalysisResult } from '../model.js';

/**
 * JSON report. Contains only public data (the analyzed address/script and
 * on-chain evidence). Never includes anything the user did not type.
 */
export function toJsonReport(result: AnalysisResult): string {
  return JSON.stringify(
    {
      $schema: 'https://github.com/Iridexx/Bitcoin_Quantum_Check/blob/main/docs/REPORT_SCHEMA.md',
      tool: 'BTC Quantum Check',
      disclaimer:
        'Public-key visibility is an exposure indicator, not proof that a private key has been recovered. ' +
        '"Not detected" means not found in the analyzed data; it is not a guarantee.',
      ...result,
    },
    null,
    2,
  );
}

/** File name deliberately contains no address. */
export function reportFileName(result: AnalysisResult): string {
  return `btc-quantum-check-report-${result.analyzedAt.slice(0, 10)}.json`;
}
