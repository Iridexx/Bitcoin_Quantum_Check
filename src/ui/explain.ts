import type { AnalysisResult, ReasonCode } from '../core/model';

/**
 * Which plain-language explanation(s) to show for a result:
 * what was found, what risk it implies, what the user can do.
 * Pure function so it can be tested and reused by the PDF report.
 */
export type ExplainKey =
  | 'KEY_IN_OUTPUT_LEGACY'
  | 'KEY_IN_OUTPUT_TAPROOT'
  | 'KEY_REVEALED_BY_REUSE'
  | 'SCRIPT_KEYS_REVEALED'
  | 'TEMPORARY'
  | 'HASH_ONLY'
  | 'SCRIPT_HIDDEN'
  | 'UNDETERMINED'
  | 'EMPTY_KEY_PUBLIC'
  | 'EMPTY_KEY_HIDDEN'
  | 'EMPTY_UNKNOWN';

const BY_REASON: Record<ReasonCode, ExplainKey> = {
  P2PK_KEY_IN_SCRIPT: 'KEY_IN_OUTPUT_LEGACY',
  BARE_MULTISIG_KEYS_IN_SCRIPT: 'KEY_IN_OUTPUT_LEGACY',
  P2TR_OUTPUT_KEY: 'KEY_IN_OUTPUT_TAPROOT',
  KEY_REVEALED_IN_SPEND: 'KEY_REVEALED_BY_REUSE',
  SCRIPT_WITH_KEYS_REVEALED_IN_SPEND: 'SCRIPT_KEYS_REVEALED',
  KEY_REVEALED_IN_UNCONFIRMED_SPEND: 'TEMPORARY',
  NO_REVELATION_FOUND: 'HASH_ONLY',
  SCRIPT_NOT_REVEALED: 'SCRIPT_HIDDEN',
  SCRIPT_REVEALED_NO_KEYS: 'UNDETERMINED',
  HISTORY_INCOMPLETE: 'UNDETERMINED',
  UNSUPPORTED_WITNESS_VERSION: 'UNDETERMINED',
  ANCHOR_OUTPUT: 'UNDETERMINED',
  NONSTANDARD_SCRIPT: 'UNDETERMINED',
};

export function explainKeys(result: AnalysisResult): ExplainKey[] {
  if (result.utxos.length === 0) {
    if (result.scriptExposure === 'KEY_PUBLIC' || result.scriptExposure === 'KEY_PUBLIC_UNCONFIRMED') return ['EMPTY_KEY_PUBLIC'];
    if (result.scriptExposure === 'NOT_REVEALED') return ['EMPTY_KEY_HIDDEN'];
    return ['EMPTY_UNKNOWN'];
  }
  const keys: ExplainKey[] = [];
  for (const u of result.utxos) {
    const k = BY_REASON[u.reason];
    if (!keys.includes(k)) keys.push(k);
  }
  return keys;
}
