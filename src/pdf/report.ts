import { jsPDF } from 'jspdf';
import type { AnalysisResult, Evidence, ExposureState, SummaryLabel } from '../core/model';
import type { Dict } from '../i18n/en';
import { explainKeys } from '../ui/explain';

type RGB = [number, number, number];

const C = {
  ink: [29, 35, 48] as RGB,
  muted: [93, 101, 117] as RGB,
  line: [222, 219, 210] as RGB,
  accent: [181, 101, 29] as RGB,
  white: [255, 255, 255] as RGB,
  panel: [247, 245, 240] as RGB,
  exposed: [138, 75, 15] as RGB,
  exposedBg: [253, 240, 225] as RGB,
  temp: [107, 90, 0] as RGB,
  tempBg: [251, 246, 217] as RGB,
  hidden: [36, 84, 58] as RGB,
  hiddenBg: [230, 242, 234] as RGB,
  unknown: [71, 80, 106] as RGB,
  unknownBg: [236, 238, 244] as RGB,
};

const TONE: Record<ExposureState, { fg: RGB; bg: RGB }> = {
  PUBLIC_KEY_IN_OUTPUT: { fg: C.exposed, bg: C.exposedBg },
  PUBLIC_KEY_PREVIOUSLY_REVEALED: { fg: C.exposed, bg: C.exposedBg },
  SCRIPT_REVEALED_KEYS: { fg: C.exposed, bg: C.exposedBg },
  TEMPORARY_MEMPOOL_EXPOSURE: { fg: C.temp, bg: C.tempBg },
  HASH_ONLY_NOT_YET_REVEALED: { fg: C.hidden, bg: C.hiddenBg },
  UNKNOWN_OR_PARTIAL: { fg: C.unknown, bg: C.unknownBg },
};

const SUMMARY_TONE: Record<SummaryLabel, { fg: RGB; bg: RGB }> = {
  PERSISTENT_EXPOSURE_DETECTED: { fg: C.exposed, bg: C.exposedBg },
  TEMPORARY_EXPOSURE_OBSERVED: { fg: C.temp, bg: C.tempBg },
  PARTIAL_ANALYSIS: { fg: C.unknown, bg: C.unknownBg },
  EXPOSURE_NOT_DETECTED: { fg: C.hidden, bg: C.hiddenBg },
  NO_UTXOS: { fg: C.unknown, bg: C.unknownBg },
};

interface TextOpts {
  size?: number;
  bold?: boolean;
  mono?: boolean;
  color?: RGB;
  indent?: number;
  gap?: number;
  width?: number;
}

/**
 * PDF report, generated entirely on the user's device (browser or Node).
 * Same content as the JSON report, in the user's language. Uses the built-in
 * Helvetica/Courier fonts (Latin-1), so text is normalized by `latin1()`.
 */
export function buildPdfReport(result: AnalysisResult, t: Dict, lang: string): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 16;
  const maxW = W - 2 * M;
  const BOTTOM = H - 18;
  let y = 0;

  const lineH = (size: number) => size * 0.44;
  const setFont = (o: TextOpts) => {
    doc.setFont(o.mono ? 'courier' : 'helvetica', o.bold ? 'bold' : 'normal');
    doc.setFontSize(o.size ?? 10);
  };
  const wrap = (s: string, o: TextOpts): string[] => {
    setFont(o);
    return doc.splitTextToSize(latin1(s), (o.width ?? maxW) - (o.indent ?? 0)) as string[];
  };
  const heightOf = (s: string, o: TextOpts = {}) => wrap(s, o).length * lineH(o.size ?? 10) + (o.gap ?? 1.6);
  const ensure = (h: number) => {
    if (y + h > BOTTOM) {
      doc.addPage();
      y = M;
    }
  };
  /** Wrapped text with page breaks. `x0` shifts the left edge (for boxes). */
  const text = (s: string, o: TextOpts = {}, x0 = M) => {
    const lh = lineH(o.size ?? 10);
    for (const line of wrap(s, o)) {
      ensure(lh);
      setFont(o);
      doc.setTextColor(...(o.color ?? C.ink));
      doc.text(line, x0 + (o.indent ?? 0), y + lh * 0.78);
      y += lh;
    }
    y += o.gap ?? 1.6;
  };
  /** `need`: space the title plus its first block require, so a title is never left alone at a page bottom. */
  const section = (title: string, need = 28) => {
    y += 5;
    ensure(need);
    doc.setFillColor(...C.accent);
    doc.rect(M, y, 1.6, 6.2, 'F');
    setFont({ size: 13, bold: true });
    doc.setTextColor(...C.ink);
    doc.text(latin1(title), M + 4, y + 4.9);
    y += 8;
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.2);
    doc.line(M, y, W - M, y);
    y += 3;
  };
  const label = (s: string, x0 = M) => text(s.toUpperCase(), { size: 7.5, bold: true, color: C.accent, gap: 0.6 }, x0);
  const bullets = (items: string[], numbered: boolean, o: TextOpts = {}, x0 = M) => {
    items.forEach((item, i) => {
      const mark = numbered ? `${i + 1}.` : '-';
      const lh = lineH(o.size ?? 10);
      ensure(lh);
      setFont({ ...o, bold: numbered });
      doc.setTextColor(...C.accent);
      doc.text(mark, x0 + 1, y + lh * 0.78);
      text(item, { ...o, indent: 6, gap: 1.2 }, x0);
    });
  };
  /** Draw a filled, rounded panel behind content produced by `body`. Kept on one page when it fits. */
  const panel = (bg: RGB, bar: RGB | null, estimate: number, body: (x0: number, w: number) => void) => {
    const pad = 4;
    if (estimate + 2 * pad < BOTTOM - M) ensure(estimate + 2 * pad);
    const top = y;
    const page = doc.getNumberOfPages();
    doc.setFillColor(...bg);
    // Draw the background first using the estimate; content never exceeds it when it stays on one page.
    doc.roundedRect(M, top, maxW, estimate + 2 * pad, 1.5, 1.5, 'F');
    if (bar) {
      doc.setFillColor(...bar);
      doc.rect(M, top, 1.6, estimate + 2 * pad, 'F');
    }
    y = top + pad;
    body(M + pad + (bar ? 1.5 : 0), maxW - 2 * pad - (bar ? 1.5 : 0));
    if (doc.getNumberOfPages() === page) y = top + estimate + 2 * pad;
    y += 3;
  };
  const btc = (sat: number) => `${(sat / 1e8).toFixed(8)} BTC`;
  const evidence = (e: Evidence, indent: number) => {
    const where = e.vin !== undefined ? `vin ${e.vin}` : e.vout !== undefined ? `vout ${e.vout}` : '';
    const conf = e.confirmed ? `${t.result.confirmedAt} ${e.blockHeight ?? '?'}` : t.result.unconfirmed;
    const tail = [where, conf, e.location, e.hashVerified ? t.result.hashVerified : ''].filter(Boolean).join(' | ');
    ensure(10);
    const top = y;
    text(t.evidenceKinds[e.kind], { size: 9, bold: true, indent: indent + 3, gap: 0.6 });
    text(tail, { size: 8.5, color: C.muted, indent: indent + 3, gap: 0.8 });
    text(`txid ${e.txid}`, { size: 7.5, mono: true, indent: indent + 3, color: C.muted, gap: 0.6 });
    for (const k of e.keys) text(`${t.result.keys} ${k}`, { size: 7.5, mono: true, indent: indent + 3, color: C.muted, gap: 0.6 });
    if (e.script && e.kind !== 'OUTPUT_SCRIPT_KEY') text(`${t.result.script}: ${e.script}`, { size: 7.5, mono: true, indent: indent + 3, color: C.muted, gap: 0.6 });
    if (y > top) {
      doc.setDrawColor(...C.line);
      doc.setLineWidth(0.6);
      doc.line(M + indent, top, M + indent, y - 0.5);
    }
    y += 2;
  };

  // ---- Header band --------------------------------------------------------
  doc.setFillColor(...C.accent);
  doc.rect(0, 0, W, 26, 'F');
  setFont({ size: 20, bold: true });
  doc.setTextColor(...C.white);
  doc.text(latin1(t.meta.appName), M, 13);
  setFont({ size: 9.5 });
  doc.text(latin1(t.meta.tagline), M, 20);
  setFont({ size: 9 });
  doc.text(`${new Date(result.analyzedAt).toISOString().replace('T', ' ').slice(0, 16)} UTC`, W - M, 13, { align: 'right' });
  doc.text(latin1(`${t.result.tipHeight} ${result.tipHeight ?? '?'}`), W - M, 20, { align: 'right' });
  y = 33;

  // ---- Summary panel ------------------------------------------------------
  const s = result.summary;
  const tone = SUMMARY_TONE[s.label];
  const inner = maxW - 9.5;
  const sumH =
    heightOf(t.summary[s.label], { size: 15, bold: true, width: inner }) +
    heightOf(t.summaryHelp[s.label], { width: inner, gap: 3 }) +
    heightOf(result.target.value, { size: 9, mono: true, width: inner, gap: 3 }) +
    13 +
    heightOf(t.scriptExposure[result.scriptExposure], { size: 9.5, width: inner, gap: 0 });
  panel(tone.bg, tone.fg, sumH, (x0, w) => {
    text(t.summary[s.label], { size: 15, bold: true, color: tone.fg, width: w }, x0);
    text(t.summaryHelp[s.label], { width: w, gap: 3 }, x0);
    text(result.target.value, { size: 9, mono: true, width: w, gap: 3 }, x0);
    const facts: [string, string][] = [
      [t.result.scriptType, t.scriptTypes[result.target.scriptType]],
      [t.result.utxos, String(s.utxoCount)],
      [t.result.total, btc(s.totalValueSat)],
      [t.result.exposed, btc(s.exposedValueSat)],
    ];
    const colW = w / facts.length;
    facts.forEach(([k, v], i) => {
      setFont({ size: 6.5, bold: true });
      doc.setTextColor(...C.muted);
      doc.text(latin1(k).toUpperCase(), x0 + i * colW, y + 3, { maxWidth: colW - 2 });
      setFont({ size: 10.5, bold: true });
      doc.setTextColor(...C.ink);
      doc.text(latin1(v), x0 + i * colW, y + 9, { maxWidth: colW - 2 });
    });
    y += 13;
    text(t.scriptExposure[result.scriptExposure], { size: 9.5, width: w, gap: 0 }, x0);
  });
  if (result.target.p2mrCandidate) text(t.result.p2mrNote, { size: 9, color: C.muted });

  // ---- What this means for you -------------------------------------------
  section(t.explainLabels.title);
  panel(C.unknownBg, null, heightOf(t.explainIntro, { size: 9, width: maxW - 8, gap: 0 }), (x0, w) =>
    text(t.explainIntro, { size: 9, color: C.unknown, width: w, gap: 0 }, x0),
  );
  for (const k of explainKeys(result)) {
    const e = t.explain[k];
    label(t.explainLabels.found);
    text(e.found, { gap: 3 });
    label(t.explainLabels.risk);
    text(e.risk, { gap: 3 });
    const w = maxW - 9.5;
    const actH =
      heightOf(t.explainLabels.actions.toUpperCase(), { size: 7.5, bold: true, gap: 1.2 }) +
      e.actions.reduce((h, a) => h + heightOf(a, { width: w, indent: 6, gap: 1.2 }), 0) -
      1.2;
    panel(C.hiddenBg, C.hidden, actH, (x0, pw) => {
      text(t.explainLabels.actions.toUpperCase(), { size: 7.5, bold: true, color: C.hidden, gap: 1.2 }, x0);
      bullets(e.actions, true, { width: pw }, x0);
    });
  }
  label(t.explainLabels.general);
  bullets(t.result.advice, false, { size: 9.5 });

  // ---- UTXOs --------------------------------------------------------------
  section(t.result.utxos, 48);
  if (result.utxos.length === 0) text(t.result.noUtxos);
  result.utxos.forEach((u, i) => {
    ensure(26);
    const st = TONE[u.state];
    const name = latin1(t.states[u.state]);
    setFont({ size: 9, bold: true });
    const bw = doc.getTextWidth(name) + 6;
    doc.setFillColor(...st.bg);
    doc.roundedRect(M, y, bw, 6, 3, 3, 'F');
    doc.setTextColor(...st.fg);
    doc.text(name, M + 3, y + 4.2);
    setFont({ size: 11, bold: true });
    doc.setTextColor(...C.ink);
    doc.text(btc(u.valueSat), W - M, y + 4.4, { align: 'right' });
    y += 8.5;
    text(`#${i + 1}  ${u.txid}:${u.vout}`, { size: 7.5, mono: true, color: C.muted, gap: 0.8 });
    text(u.confirmed ? `${t.result.confirmedAt} ${u.blockHeight ?? '?'}` : t.result.unconfirmed, { size: 8.5, color: C.muted, gap: 1.8 });
    text(t.reasons[u.reason], { gap: 2.5 });
    u.evidence.forEach((e) => evidence(e, 2));
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.2);
    doc.line(M, y, W - M, y);
    y += 3;
  });

  // ---- Revelations --------------------------------------------------------
  section(t.result.revelationsTitle);
  if (result.revelations.length === 0) text(t.result.noRevelations, { color: C.muted });
  result.revelations.forEach((r) => evidence(r.evidence, 0));

  // ---- Where / privacy ----------------------------------------------------
  section(t.where.title);
  const src = result.dataSource.name;
  text(t.where.done.replace('{source}', src), { gap: 3 });
  label(t.where.seenTitle.replace('{source}', src));
  bullets(t.where.seen, false);
  text(t.where.risk, { gap: 3 });
  label(t.where.notSeenTitle);
  bullets(t.where.notSeen, false);
  y += 1.5;
  const pw0 = maxW - 9.5;
  const protH =
    heightOf(t.where.protectTitle.toUpperCase(), { size: 7.5, bold: true, gap: 1.2 }) +
    t.where.protect.reduce((h, a) => h + heightOf(a, { width: pw0, indent: 6, gap: 1.2 }), 0) -
    1.2;
  panel(C.hiddenBg, C.hidden, protH, (x0, pw) => {
    text(t.where.protectTitle.toUpperCase(), { size: 7.5, bold: true, color: C.hidden, gap: 1.2 }, x0);
    bullets(t.where.protect, true, { width: pw }, x0);
  });

  // ---- Limits -------------------------------------------------------------
  section(t.result.limitationsTitle);
  bullets(result.limitations.map((l) => t.limitations[l]), false, { size: 9.5 });

  // ---- Footer on every page ----------------------------------------------
  const pages = doc.getNumberOfPages();
  const meta = latin1(
    `${t.result.source}: ${result.dataSource.name}  |  ${t.result.rules}: ${result.rulesVersion}  |  engine ${result.engineVersion}`,
  );
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.line);
    doc.setLineWidth(0.2);
    doc.line(M, H - 14, W - M, H - 14);
    setFont({ size: 7.5 });
    doc.setTextColor(...C.muted);
    doc.text(meta, M, H - 10);
    doc.text(latin1(t.footer.disclaimer), M, H - 6.5);
    doc.text(`${p} / ${pages}`, W - M, H - 10, { align: 'right' });
  }
  doc.setProperties({ title: `${t.meta.appName} - ${t.result.title}`, creator: t.meta.appName });
  doc.setLanguage(lang === 'it' ? 'it' : 'en-US');
  return doc;
}

/** File name deliberately contains no address. */
export function pdfFileName(result: AnalysisResult): string {
  return `btc-quantum-check-report-${result.analyzedAt.slice(0, 10)}.pdf`;
}

/** Map typographic characters to Latin-1 equivalents; drop anything else outside Latin-1. */
export function latin1(s: string): string {
  return s
    .replace(/…/g, '...')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/→/g, '->')
    .replace(/·/g, '-')
    .replace(/[^\x09\x0a\x20-\x7e -ÿ]/g, '');
}
