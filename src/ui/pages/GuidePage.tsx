import { useI18n } from '../../i18n';

const SOURCES: [string, string][] = [
  ['Bitcoin Developer Guide — Transactions', 'https://developer.bitcoin.org/devguide/transactions.html'],
  ['BIP 341 — Taproot', 'https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki'],
  ['BIP 342 — Tapscript', 'https://github.com/bitcoin/bips/blob/master/bip-0342.mediawiki'],
  ['BIP 360 — P2MR (Draft)', 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki'],
  ['Bitcoin Core — Output descriptors', 'https://github.com/bitcoin/bitcoin/blob/master/doc/descriptors.md'],
];

export function GuidePage() {
  const { t } = useI18n();
  return (
    <section className="page prose">
      <h1>{t.guide.title}</h1>
      {t.guide.sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          <p>{s.p}</p>
        </section>
      ))}
      <h2>{t.guide.glossaryTitle}</h2>
      <dl className="glossary">
        {t.guide.glossary.map(([term, def]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{def}</dd>
          </div>
        ))}
      </dl>
      <h2>{t.guide.sourcesTitle}</h2>
      <ul>
        {SOURCES.map(([label, url]) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          </li>
        ))}
      </ul>
      <p className="muted small">{t.guide.updated}</p>
    </section>
  );
}
