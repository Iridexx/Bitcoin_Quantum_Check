/**
 * Core data model. Pure TypeScript, no DOM: this module (and everything under
 * src/core) must be runnable unchanged on a future Node backend.
 *
 * All binary values are lowercase hex strings so results are JSON-friendly.
 */

export const ENGINE_VERSION = '0.1.0';
/** Bump on any change to classification semantics (see docs/CLASSIFICATION_MATRIX.md). */
export const RULES_VERSION = '2026-12-05.1';
export const REPORT_SCHEMA_VERSION = 1;

export type Network = 'mainnet';

export type ScriptType =
  | 'p2pk'
  | 'p2pkh'
  | 'p2sh'
  | 'p2wpkh'
  | 'p2wsh'
  | 'p2tr'
  | 'p2a'
  | 'bare_multisig'
  | 'witness_unknown'
  | 'op_return'
  | 'nonstandard';

/** Per-UTXO exposure states (plan sec. 5). */
export type ExposureState =
  | 'PUBLIC_KEY_IN_OUTPUT'
  | 'PUBLIC_KEY_PREVIOUSLY_REVEALED'
  | 'HASH_ONLY_NOT_YET_REVEALED'
  | 'SCRIPT_REVEALED_KEYS'
  | 'TEMPORARY_MEMPOOL_EXPOSURE'
  | 'UNKNOWN_OR_PARTIAL';

/** Machine-readable reason for a state; the UI translates it. */
export type ReasonCode =
  | 'P2PK_KEY_IN_SCRIPT'
  | 'P2TR_OUTPUT_KEY'
  | 'BARE_MULTISIG_KEYS_IN_SCRIPT'
  | 'KEY_REVEALED_IN_SPEND'
  | 'SCRIPT_WITH_KEYS_REVEALED_IN_SPEND'
  | 'KEY_REVEALED_IN_UNCONFIRMED_SPEND'
  | 'NO_REVELATION_FOUND'
  | 'SCRIPT_NOT_REVEALED'
  | 'SCRIPT_REVEALED_NO_KEYS'
  | 'HISTORY_INCOMPLETE'
  | 'UNSUPPORTED_WITNESS_VERSION'
  | 'ANCHOR_OUTPUT'
  | 'NONSTANDARD_SCRIPT';

export type SummaryLabel =
  | 'PERSISTENT_EXPOSURE_DETECTED'
  | 'TEMPORARY_EXPOSURE_OBSERVED'
  | 'PARTIAL_ANALYSIS'
  | 'EXPOSURE_NOT_DETECTED'
  | 'NO_UTXOS';

/** Exposure of the script itself, independent of current funds. */
export type ScriptExposure = 'KEY_PUBLIC' | 'KEY_PUBLIC_UNCONFIRMED' | 'NOT_REVEALED' | 'UNKNOWN';

// ---------------------------------------------------------------------------
// Normalized chain data (what every data source adapter must return)
// ---------------------------------------------------------------------------

export interface TxStatus {
  confirmed: boolean;
  blockHeight?: number;
  /** Unix seconds. */
  blockTime?: number;
}

export interface NormalizedInput {
  prevTxid: string;
  prevVout: number;
  coinbase: boolean;
  /** scriptPubKey of the output being spent; null when the source cannot tell. */
  prevScriptPubKey: string | null;
  prevValueSat: number | null;
  scriptSig: string;
  witness: string[];
}

export interface NormalizedOutput {
  scriptPubKey: string;
  valueSat: number;
}

export interface NormalizedTx {
  txid: string;
  status: TxStatus;
  inputs: NormalizedInput[];
  outputs: NormalizedOutput[];
}

export interface ScriptActivity {
  /** Every known tx that funds or spends the script. Order not guaranteed. */
  txs: NormalizedTx[];
  /** False when the source stopped early (pagination cap, partial index...). */
  complete: boolean;
}

export interface UtxoRef {
  txid: string;
  vout: number;
  valueSat: number;
  status: TxStatus;
}

// ---------------------------------------------------------------------------
// Analysis target and result
// ---------------------------------------------------------------------------

export type TargetKind = 'address' | 'pubkey';

export interface AnalysisTarget {
  kind: TargetKind;
  /** Normalized user input (address, or pubkey hex for P2PK). */
  value: string;
  network: Network;
  scriptPubKey: string;
  scriptType: ScriptType;
  /** Set for witness outputs. */
  witnessVersion?: number;
  /** True for a witness v2 / 32-byte program (BIP-360 P2MR draft shape). */
  p2mrCandidate?: boolean;
}

export type EvidenceKind =
  | 'OUTPUT_SCRIPT_KEY'
  | 'SPEND_REVEALED_KEY'
  | 'SPEND_REVEALED_SCRIPT'
  | 'TAPROOT_SCRIPT_PATH'
  | 'TAPROOT_KEY_PATH';

export interface Evidence {
  kind: EvidenceKind;
  txid: string;
  /** Output index when the evidence is an output, input index when it is a spend. */
  vout?: number;
  vin?: number;
  confirmed: boolean;
  blockHeight?: number;
  /** Public key(s) or script involved, hex. */
  keys: string[];
  script?: string;
  /** e.g. 'witness', 'scriptSig', 'redeemScript', 'witnessScript', 'tapscript', 'control-block'. */
  location?: string;
  /** True when a hash commitment was recomputed and matched (proof of binding). */
  hashVerified?: boolean;
}

export interface UtxoResult {
  txid: string;
  vout: number;
  valueSat: number;
  confirmed: boolean;
  blockHeight?: number;
  state: ExposureState;
  reason: ReasonCode;
  evidence: Evidence[];
}

export type LimitationCode =
  | 'SINGLE_SCRIPT_ONLY'
  | 'HISTORY_INCOMPLETE'
  | 'CROSS_TYPE_KEY_REUSE_NOT_CHECKED'
  | 'MEMPOOL_SNAPSHOT_ONLY'
  | 'PROVIDER_TRUSTED'
  | 'TAPROOT_INTERNAL_KEY_NOT_LINKED';

export interface DataSourceInfo {
  id: string;
  name: string;
  /** Base URL of the explorer for human-readable links. */
  explorerUrl: string;
}

export interface Revelation {
  kind: 'KEY' | 'SCRIPT' | 'TAPROOT_KEY_PATH' | 'TAPROOT_SCRIPT_PATH';
  keys: string[];
  script?: string;
  evidence: Evidence;
}

export interface AnalysisResult {
  schemaVersion: typeof REPORT_SCHEMA_VERSION;
  engineVersion: string;
  rulesVersion: string;
  analyzedAt: string;
  tipHeight: number | null;
  dataSource: DataSourceInfo;
  target: AnalysisTarget;
  complete: boolean;
  scriptExposure: ScriptExposure;
  summary: {
    label: SummaryLabel;
    utxoCount: number;
    totalValueSat: number;
    exposedValueSat: number;
    countsByState: Record<ExposureState, number>;
  };
  utxos: UtxoResult[];
  revelations: Revelation[];
  history: { txCount: number; fundingOutputs: number; spentOutputs: number };
  limitations: LimitationCode[];
}
