import { toJsonReport, reportFileName } from '../../core/report/json';
import type { AnalysisResult, Evidence, ExposureState } from '../../core/model';
import { useI18n } from '../../i18n';
import { explainKeys } from '../explain';
import { formatBtc, formatDate, short } from '../format';

const STATE_TONE: Record<ExposureState, string> = {
  PUBLIC_KEY_IN_OUTPUT: 'tone-exposed',
  PUBLIC_KEY_PREVIOUSLY_REVEALED: 'tone-exposed',
  SCRIPT_REVEALED_KEYS: 'tone-exposed',
  TEMPORARY_MEMPOOL_EXPOSURE: 'tone-temp',
  HASH_ONLY_NOT_YET_REVEALED: 'tone-hidden',
  UNKNOWN_OR_PARTIAL: 'tone-unknown',
};

export function ResultView({ result }: { result: AnalysisResult }) {
  const { t, lang } = useI18n();
  const explorer = result.dataSource.explorerUrl;
  const txLink = (txid: string) => `${explorer}/tx/${txid}`;

  function download() {
    const blob = new Blob([toJsonReport(result)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = reportFileName(result);
    a.click();
    URL.revokeObjectURL(url);
  }

  async function downloadPdf() {
    // Loaded on demand so the PDF library is not part of the initial page.
    const { buildPdfReport, pdfFileName } = await import('../../pdf/report');
    buildPdfReport(result, t, lang).save(pdfFileName(result));
  }

  const s = result.summary;
  return (
    <article className="result">
      <header className={`summary ${s.label}`}>
        <h2>{t.summary[s.label]}</h2>
        <p>{t.summaryHelp[s.label]}</p>
        <dl className="facts">
          <div>
            <dt>{t.result.scriptType}</dt>
            <dd>{t.scriptTypes[result.target.scriptType]}</dd>
          </div>
          <div>
            <dt>{t.result.utxos}</dt>
            <dd>{s.utxoCount}</dd>
          </div>
          <div>
            <dt>{t.result.total}</dt>
            <dd>{formatBtc(s.totalValueSat, lang)}</dd>
          </div>
          <div>
            <dt>{t.result.exposed}</dt>
            <dd>{formatBtc(s.exposedValueSat, lang)}</dd>
          </div>
        </dl>
        <p className="address mono">{result.target.value}</p>
        <p className="script-exposure">{t.scriptExposure[result.scriptExposure]}</p>
        {result.target.p2mrCandidate && <p className="muted">{t.result.p2mrNote}</p>}
      </header>

      <section className="explain">
        <h3>{t.explainLabels.title}</h3>
        <p className="notice-box">{t.explainIntro}</p>
        {explainKeys(result).map((k) => (
          <div className="explain-card" key={k}>
            <h4>{t.explainLabels.found}</h4>
            <p>{t.explain[k].found}</p>
            <h4>{t.explainLabels.risk}</h4>
            <p>{t.explain[k].risk}</p>
            <h4>{t.explainLabels.actions}</h4>
            <ol>
              {t.explain[k].actions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ol>
          </div>
        ))}
        <h4>{t.explainLabels.general}</h4>
        <ul>
          {t.result.advice.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </section>

      {s.utxoCount === 0 ? (
        <p>{t.result.noUtxos}</p>
      ) : (
        <div className="table-wrap">
          <table className="utxos">
            <thead>
              <tr>
                <th>{t.result.table.output}</th>
                <th>{t.result.table.amount}</th>
                <th>{t.result.table.state}</th>
                <th>{t.result.table.why}</th>
              </tr>
            </thead>
            <tbody>
              {result.utxos.map((u) => (
                <tr key={`${u.txid}:${u.vout}`}>
                  <td className="mono">
                    <a href={txLink(u.txid)} target="_blank" rel="noopener noreferrer">
                      {short(u.txid)}:{u.vout}
                    </a>
                    <div className="muted small">
                      {u.confirmed ? `${t.result.confirmedAt} ${u.blockHeight ?? '?'}` : t.result.unconfirmed}
                    </div>
                  </td>
                  <td className="num">{formatBtc(u.valueSat, lang)}</td>
                  <td>
                    <span className={`badge ${STATE_TONE[u.state]}`}>{t.states[u.state]}</span>
                  </td>
                  <td>
                    {t.reasons[u.reason]}
                    {u.evidence.length > 0 && (
                      <details>
                        <summary>{t.result.showEvidence}</summary>
                        {u.evidence.map((e, i) => (
                          <EvidenceItem key={i} e={e} txLink={txLink} />
                        ))}
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section>
        <h3>{t.result.revelationsTitle}</h3>
        {result.revelations.length === 0 ? (
          <p className="muted">{t.result.noRevelations}</p>
        ) : (
          result.revelations.map((r, i) => <EvidenceItem key={i} e={r.evidence} txLink={txLink} />)
        )}
      </section>

      <section className="where">
        <h3>{t.where.title}</h3>
        <p>{t.where.done.replace('{source}', result.dataSource.name)}</p>
        <h4>{t.where.seenTitle.replace('{source}', result.dataSource.name)}</h4>
        <ul>
          {t.where.seen.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p>{t.where.risk}</p>
        <h4>{t.where.notSeenTitle}</h4>
        <ul>
          {t.where.notSeen.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <h4>{t.where.protectTitle}</h4>
        <ol>
          {t.where.protect.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </section>

      <section>
        <h3>{t.result.limitationsTitle}</h3>
        <ul>
          {result.limitations.map((l) => (
            <li key={l}>{t.limitations[l]}</li>
          ))}
        </ul>
      </section>

      <footer className="meta">
        <dl className="facts small">
          <div>
            <dt>{t.result.analyzedAt}</dt>
            <dd>{formatDate(result.analyzedAt, lang)}</dd>
          </div>
          <div>
            <dt>{t.result.tipHeight}</dt>
            <dd>{result.tipHeight ?? '?'}</dd>
          </div>
          <div>
            <dt>{t.result.source}</dt>
            <dd>{result.dataSource.name}</dd>
          </div>
          <div>
            <dt>{t.result.rules}</dt>
            <dd className="mono">{result.rulesVersion}</dd>
          </div>
        </dl>
        <div className="actions">
          <button type="button" onClick={downloadPdf}>
            {t.result.exportPdf}
          </button>
          <button type="button" className="secondary" onClick={download}>
            {t.result.exportJson}
          </button>
        </div>
      </footer>
    </article>
  );
}

function EvidenceItem({ e, txLink }: { e: Evidence; txLink: (txid: string) => string }) {
  const { t } = useI18n();
  const where = e.vin !== undefined ? `vin ${e.vin}` : e.vout !== undefined ? `vout ${e.vout}` : '';
  return (
    <div className="evidence">
      <div>
        <strong>{t.evidenceKinds[e.kind]}</strong> ·{' '}
        <a className="mono" href={txLink(e.txid)} target="_blank" rel="noopener noreferrer">
          {short(e.txid)}
        </a>{' '}
        {where} · {e.confirmed ? `${t.result.confirmedAt} ${e.blockHeight ?? '?'}` : t.result.unconfirmed}
        {e.location ? ` · ${e.location}` : ''}
        {e.hashVerified ? ` · ✓ ${t.result.hashVerified}` : ''}
      </div>
      {e.keys.length > 0 && (
        <div className="small">
          {t.result.keys}:
          {e.keys.map((k) => (
            <code key={k} className="key">
              {k}
            </code>
          ))}
        </div>
      )}
      {e.script && e.kind !== 'OUTPUT_SCRIPT_KEY' && (
        <div className="small">
          {t.result.script}: <code className="key">{e.script}</code>
        </div>
      )}
    </div>
  );
}
