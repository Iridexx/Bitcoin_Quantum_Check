import { jsPDF } from 'jspdf';
import type { AnalysisResult, Evidence } from '../core/model';
import type { Dict } from '../i18n/en';
import { explainKeys } from '../ui/explain';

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
  let y = M;

  const ensure = (h: number) => {
    if (y + h > H - M - 8) {
      doc.addPage();
      y = M;
    }
  };
  const text = (s: string, o: { size?: number; bold?: boolean; mono?: boolean; color?: number; indent?: number; gap?: number } = {}) => {
    const size = o.size ?? 10;
    doc.setFont(o.mono ? 'courier' : 'helvetica', o.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(o.color ?? 20);
    const indent = o.indent ?? 0;
    const lh = size * 0.42;
    for (const line of doc.splitTextToSize(latin1(s), maxW - indent) as string[]) {
      ensure(lh);
      doc.text(line, M + indent, y + lh * 0.8);
      y += lh;
    }
    y += o.gap ?? 1.5;
  };
  const heading = (s: string) => {
    y += 3;
    ensure(12);
    text(s, { size: 13, bold: true, gap: 2 });
  };
  const rule = () => {
    ensure(3);
    doc.setDrawColor(200);
    doc.line(M, y, W - M, y);
    y += 3;
  };
  const btc = (sat: number) => `${(sat / 1e8).toFixed(8)} BTC`;
  const evidence = (e: Evidence, indent: number) => {
    const where = e.vin !== undefined ? `vin ${e.vin}` : e.vout !== undefined ? `vout ${e.vout}` : '';
    const conf = e.confirmed ? `${t.result.confirmedAt} ${e.blockHeight ?? '?'}` : t.result.unconfirmed;
    const tail = [where, conf, e.location, e.hashVerified ? t.result.hashVerified : ''].filter(Boolean).join(' - ');
    text(`${t.evidenceKinds[e.kind]} - ${tail}`, { size: 9, indent });
    text(`txid ${e.txid}`, { size: 8, mono: true, indent, color: 80 });
    for (const k of e.keys) text(`${t.result.keys} ${k}`, { size: 8, mono: true, indent, color: 80 });
    if (e.script && e.kind !== 'OUTPUT_SCRIPT_KEY') text(`${t.result.script}: ${e.script}`, { size: 8, mono: true, indent, color: 80 });
  };

  const s = result.summary;
  text(t.meta.appName, { size: 18, bold: true, gap: 1 });
  text(`${t.result.title} - ${new Date(result.analyzedAt).toISOString().replace('T', ' ').slice(0, 16)} UTC`, { size: 10, color: 90, gap: 3 });
  rule();

  text(t.summary[s.label], { size: 14, bold: true });
  text(t.summaryHelp[s.label]);
  text(result.target.value, { mono: true, size: 9 });
  text(`${t.result.scriptType}: ${t.scriptTypes[result.target.scriptType]}`);
  text(`${t.result.utxos}: ${s.utxoCount}   ${t.result.total}: ${btc(s.totalValueSat)}   ${t.result.exposed}: ${btc(s.exposedValueSat)}`);
  text(t.scriptExposure[result.scriptExposure]);
  if (result.target.p2mrCandidate) text(t.result.p2mrNote, { size: 9, color: 90 });

  heading(t.explainLabels.title);
  text(t.explainIntro, { size: 9, color: 70 });
  for (const k of explainKeys(result)) {
    const e = t.explain[k];
    text(t.explainLabels.found, { bold: true, gap: 0.5 });
    text(e.found);
    text(t.explainLabels.risk, { bold: true, gap: 0.5 });
    text(e.risk);
    text(t.explainLabels.actions, { bold: true, gap: 0.5 });
    e.actions.forEach((x, i) => text(`${i + 1}. ${x}`, { indent: 3 }));
    y += 1.5;
  }

  heading(t.result.utxos);
  if (result.utxos.length === 0) text(t.result.noUtxos);
  result.utxos.forEach((u, i) => {
    ensure(22);
    text(`${i + 1}. ${t.states[u.state]} - ${btc(u.valueSat)}`, { bold: true });
    text(`${u.txid}:${u.vout}`, { size: 8, mono: true, indent: 4, color: 80 });
    text(u.confirmed ? `${t.result.confirmedAt} ${u.blockHeight ?? '?'}` : t.result.unconfirmed, { size: 9, indent: 4, color: 90 });
    text(t.reasons[u.reason], { indent: 4 });
    u.evidence.forEach((e) => evidence(e, 8));
    y += 1.5;
  });

  heading(t.result.revelationsTitle);
  if (result.revelations.length === 0) text(t.result.noRevelations);
  result.revelations.forEach((r) => evidence(r.evidence, 0));

  heading(t.explainLabels.general);
  t.result.advice.forEach((a) => text(`- ${a}`));

  heading(t.result.limitationsTitle);
  result.limitations.forEach((l) => text(`- ${t.limitations[l]}`));

  y += 2;
  rule();
  text(
    `${t.result.source}: ${result.dataSource.name} (${result.dataSource.explorerUrl})   ${t.result.tipHeight}: ${result.tipHeight ?? '?'}   ` +
      `${t.result.rules}: ${result.rulesVersion}   engine ${result.engineVersion}`,
    { size: 8, color: 90 },
  );
  text(t.footer.disclaimer, { size: 8, color: 90 });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`${t.meta.appName} - ${p}/${pages}`, W - M, H - 8, { align: 'right' });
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
