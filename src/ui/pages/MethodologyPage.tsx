import { RULES_VERSION } from '../../core/model';
import { useI18n } from '../../i18n';

export function MethodologyPage() {
  const { t } = useI18n();
  const m = t.methodology;
  return (
    <section className="page prose">
      <h1>{m.title}</h1>
      <p>{m.intro}</p>
      <h2>{m.matrixTitle}</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{m.colType}</th>
              <th>{m.colRule}</th>
            </tr>
          </thead>
          <tbody>
            {m.rows.map(([type, rule]) => (
              <tr key={type}>
                <td>
                  <strong>{type}</strong>
                </td>
                <td>{rule}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>{m.neverTitle}</h2>
      <ul>
        {m.never.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <p className="muted small mono">rules {RULES_VERSION}</p>
    </section>
  );
}
