import { useI18n } from '../../i18n';

export function PrivacyPage() {
  const { t } = useI18n();
  return (
    <section className="page prose">
      <h1>{t.privacy.title}</h1>
      <ul>
        {t.privacy.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </section>
  );
}
