import { bytesToHex, hexToBytes } from '../bitcoin/bytes.js';
import { classifyScript, type ClassifiedScript } from '../bitcoin/script.js';
import type { ChainDataSource } from '../datasource/types.js';
import {
  ENGINE_VERSION,
  REPORT_SCHEMA_VERSION,
  RULES_VERSION,
  type AnalysisResult,
  type AnalysisTarget,
  type DataSourceInfo,
  type Evidence,
  type ExposureState,
  type LimitationCode,
  type NormalizedTx,
  type ReasonCode,
  type Revelation,
  type ScriptActivity,
  type ScriptExposure,
  type SummaryLabel,
  type UtxoRef,
  type UtxoResult,
} from '../model.js';
import { analyzeSpend } from './spend.js';

export interface AnalyzeOptions {
  signal?: AbortSignal;
  now?: () => Date;
}

/** Fetch data through the adapter, then run the pure evaluation. */
export async function analyze(
  target: AnalysisTarget,
  source: ChainDataSource,
  opts: AnalyzeOptions = {},
): Promise<AnalysisResult> {
  const script = hexToBytes(target.scriptPubKey);
  const [tipHeight, activity, utxos] = await Promise.all([
    source.getTipHeight(opts.signal).catch(() => null),
    source.getScriptActivity(script, opts.signal),
    source.getScriptUtxos(script, opts.signal),
  ]);
  return evaluate({
    target,
    activity,
    utxos,
    tipHeight,
    dataSource: source.info,
    analyzedAt: (opts.now ?? (() => new Date()))(),
  });
}

export interface EvaluateInput {
  target: AnalysisTarget;
  activity: ScriptActivity;
  utxos: UtxoRef[];
  tipHeight: number | null;
  dataSource: DataSourceInfo;
  analyzedAt: Date;
}

const PERSISTENT: ReadonlySet<ExposureState> = new Set([
  'PUBLIC_KEY_IN_OUTPUT',
  'PUBLIC_KEY_PREVIOUSLY_REVEALED',
  'SCRIPT_REVEALED_KEYS',
]);

/**
 * Pure, deterministic classification. Same input => same output.
 * Rules are documented in docs/CLASSIFICATION_MATRIX.md; change both together.
 */
export function evaluate(input: EvaluateInput): AnalysisResult {
  const { target, activity, tipHeight, dataSource, analyzedAt } = input;
  const locking = classifyScript(hexToBytes(target.scriptPubKey));
  const txs = dedupeTxs(activity.txs);

  let fundingOutputs = 0;
  let spentOutputs = 0;
  const revelations: Revelation[] = [];
  for (const tx of txs) {
    tx.outputs.forEach((o) => {
      if (o.scriptPubKey === target.scriptPubKey) fundingOutputs++;
    });
    tx.inputs.forEach((inp, vin) => {
      if (inp.coinbase || inp.prevScriptPubKey !== target.scriptPubKey) return;
      spentOutputs++;
      const rev = analyzeSpend(locking, inp, tx.txid, vin, tx.status);
      if (rev) revelations.push(rev);
    });
  }
  const revs = dedupeRevelations(revelations);

  const utxos = [...input.utxos]
    .sort(byChainOrder)
    .map((u) => classifyUtxo(u, target, locking, revs, activity.complete));

  const countsByState = emptyCounts();
  let totalValueSat = 0;
  let exposedValueSat = 0;
  for (const u of utxos) {
    countsByState[u.state]++;
    totalValueSat += u.valueSat;
    if (PERSISTENT.has(u.state)) exposedValueSat += u.valueSat;
  }

  return {
    schemaVersion: REPORT_SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION,
    rulesVersion: RULES_VERSION,
    analyzedAt: analyzedAt.toISOString(),
    tipHeight,
    dataSource,
    target,
    complete: activity.complete,
    scriptExposure: scriptExposure(locking, revs, activity.complete),
    summary: {
      label: summaryLabel(utxos),
      utxoCount: utxos.length,
      totalValueSat,
      exposedValueSat,
      countsByState,
    },
    utxos,
    revelations: revs,
    history: { txCount: txs.length, fundingOutputs, spentOutputs },
    limitations: limitations(locking, activity.complete),
  };
}

function classifyUtxo(
  u: UtxoRef,
  target: AnalysisTarget,
  locking: ClassifiedScript,
  revs: Revelation[],
  complete: boolean,
): UtxoResult {
  const base = {
    txid: u.txid,
    vout: u.vout,
    valueSat: u.valueSat,
    confirmed: u.status.confirmed,
    ...(u.status.blockHeight !== undefined ? { blockHeight: u.status.blockHeight } : {}),
  };
  const outputEvidence = (): Evidence => ({
    kind: 'OUTPUT_SCRIPT_KEY',
    txid: u.txid,
    vout: u.vout,
    confirmed: u.status.confirmed,
    ...(u.status.blockHeight !== undefined ? { blockHeight: u.status.blockHeight } : {}),
    keys: locking.keys.map(bytesToHex),
    script: target.scriptPubKey,
    location: 'scriptPubKey',
  });
  const r = (state: ExposureState, reason: ReasonCode, evidence: Evidence[] = []): UtxoResult => ({
    ...base,
    state,
    reason,
    evidence,
  });

  const confirmed = revs.filter((x) => x.evidence.confirmed);
  const unconfirmed = revs.filter((x) => !x.evidence.confirmed);

  switch (locking.type) {
    case 'p2pk':
      return r('PUBLIC_KEY_IN_OUTPUT', 'P2PK_KEY_IN_SCRIPT', [outputEvidence()]);
    case 'bare_multisig':
      return r('PUBLIC_KEY_IN_OUTPUT', 'BARE_MULTISIG_KEYS_IN_SCRIPT', [outputEvidence()]);
    case 'p2tr': {
      const extra = revs.filter((x) => x.kind === 'TAPROOT_SCRIPT_PATH').map((x) => x.evidence);
      return r('PUBLIC_KEY_IN_OUTPUT', 'P2TR_OUTPUT_KEY', [outputEvidence(), ...extra]);
    }
    case 'p2pkh':
    case 'p2wpkh': {
      const c = confirmed.find((x) => x.kind === 'KEY');
      if (c) return r('PUBLIC_KEY_PREVIOUSLY_REVEALED', 'KEY_REVEALED_IN_SPEND', [c.evidence]);
      const m = unconfirmed.find((x) => x.kind === 'KEY');
      if (m) return r('TEMPORARY_MEMPOOL_EXPOSURE', 'KEY_REVEALED_IN_UNCONFIRMED_SPEND', [m.evidence]);
      return complete
        ? r('HASH_ONLY_NOT_YET_REVEALED', 'NO_REVELATION_FOUND')
        : r('UNKNOWN_OR_PARTIAL', 'HISTORY_INCOMPLETE');
    }
    case 'p2sh':
    case 'p2wsh': {
      const key = confirmed.find((x) => x.kind === 'KEY');
      if (key) return r('PUBLIC_KEY_PREVIOUSLY_REVEALED', 'KEY_REVEALED_IN_SPEND', [key.evidence]);
      const withKeys = confirmed.find((x) => x.kind === 'SCRIPT' && x.keys.length > 0);
      if (withKeys) return r('SCRIPT_REVEALED_KEYS', 'SCRIPT_WITH_KEYS_REVEALED_IN_SPEND', [withKeys.evidence]);
      const m = unconfirmed.find((x) => x.keys.length > 0);
      if (m) return r('TEMPORARY_MEMPOOL_EXPOSURE', 'KEY_REVEALED_IN_UNCONFIRMED_SPEND', [m.evidence]);
      const noKeys = confirmed.find((x) => x.kind === 'SCRIPT');
      if (noKeys) return r('UNKNOWN_OR_PARTIAL', 'SCRIPT_REVEALED_NO_KEYS', [noKeys.evidence]);
      // Never spent: the script behind the hash is unknown, so we cannot say what it contains.
      return r('UNKNOWN_OR_PARTIAL', complete ? 'SCRIPT_NOT_REVEALED' : 'HISTORY_INCOMPLETE');
    }
    case 'p2a':
      return r('UNKNOWN_OR_PARTIAL', 'ANCHOR_OUTPUT');
    case 'witness_unknown':
      return r('UNKNOWN_OR_PARTIAL', 'UNSUPPORTED_WITNESS_VERSION');
    default:
      return r('UNKNOWN_OR_PARTIAL', 'NONSTANDARD_SCRIPT');
  }
}

function scriptExposure(locking: ClassifiedScript, revs: Revelation[], complete: boolean): ScriptExposure {
  if (locking.keys.length > 0) return 'KEY_PUBLIC';
  if (revs.some((x) => x.evidence.confirmed && x.keys.length > 0)) return 'KEY_PUBLIC';
  if (revs.some((x) => !x.evidence.confirmed && x.keys.length > 0)) return 'KEY_PUBLIC_UNCONFIRMED';
  if ((locking.type === 'p2pkh' || locking.type === 'p2wpkh') && complete) return 'NOT_REVEALED';
  return 'UNKNOWN';
}

function summaryLabel(utxos: UtxoResult[]): SummaryLabel {
  if (utxos.length === 0) return 'NO_UTXOS';
  if (utxos.some((u) => PERSISTENT.has(u.state))) return 'PERSISTENT_EXPOSURE_DETECTED';
  if (utxos.some((u) => u.state === 'TEMPORARY_MEMPOOL_EXPOSURE')) return 'TEMPORARY_EXPOSURE_OBSERVED';
  if (utxos.some((u) => u.state === 'UNKNOWN_OR_PARTIAL')) return 'PARTIAL_ANALYSIS';
  return 'EXPOSURE_NOT_DETECTED';
}

function limitations(locking: ClassifiedScript, complete: boolean): LimitationCode[] {
  const l: LimitationCode[] = ['SINGLE_SCRIPT_ONLY', 'PROVIDER_TRUSTED', 'MEMPOOL_SNAPSHOT_ONLY'];
  if (!complete) l.push('HISTORY_INCOMPLETE');
  if (['p2pk', 'p2pkh', 'p2wpkh', 'p2sh', 'p2wsh', 'bare_multisig'].includes(locking.type)) {
    l.push('CROSS_TYPE_KEY_REUSE_NOT_CHECKED');
  }
  if (locking.type === 'p2tr') l.push('TAPROOT_INTERNAL_KEY_NOT_LINKED');
  return l;
}

function emptyCounts(): Record<ExposureState, number> {
  return {
    PUBLIC_KEY_IN_OUTPUT: 0,
    PUBLIC_KEY_PREVIOUSLY_REVEALED: 0,
    HASH_ONLY_NOT_YET_REVEALED: 0,
    SCRIPT_REVEALED_KEYS: 0,
    TEMPORARY_MEMPOOL_EXPOSURE: 0,
    UNKNOWN_OR_PARTIAL: 0,
  };
}

function dedupeTxs(txs: NormalizedTx[]): NormalizedTx[] {
  const m = new Map<string, NormalizedTx>();
  for (const t of txs) if (!m.has(t.txid)) m.set(t.txid, t);
  return [...m.values()];
}

/** Keep one revelation per (kind, keys, script): confirmed first, then the earliest block. */
function dedupeRevelations(revs: Revelation[]): Revelation[] {
  const sorted = [...revs].sort((a, b) => evidenceOrder(a.evidence) - evidenceOrder(b.evidence));
  const seen = new Set<string>();
  const out: Revelation[] = [];
  for (const r of sorted) {
    const id = `${r.kind}|${r.keys.join(',')}|${r.script ?? ''}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(r);
  }
  return out;
}

function evidenceOrder(e: Evidence): number {
  return e.confirmed ? (e.blockHeight ?? Number.MAX_SAFE_INTEGER - 1) : Number.MAX_SAFE_INTEGER;
}

function byChainOrder(a: UtxoRef, b: UtxoRef): number {
  const ha = a.status.confirmed ? (a.status.blockHeight ?? 0) : Number.MAX_SAFE_INTEGER;
  const hb = b.status.confirmed ? (b.status.blockHeight ?? 0) : Number.MAX_SAFE_INTEGER;
  return ha - hb || (a.txid < b.txid ? -1 : a.txid > b.txid ? 1 : a.vout - b.vout);
}
