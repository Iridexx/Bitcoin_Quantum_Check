import { donationConfig } from '../config/donations';
import { appConfig } from '../config/app';
import { useI18n, type Lang } from '../i18n';
import { AnalyzePage } from './pages/AnalyzePage';
import { DonatePage } from './pages/DonatePage';
import { GuidePage } from './pages/GuidePage';
import { MethodologyPage } from './pages/MethodologyPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { href, useRoute, type Route } from './router';

export function App() {
  const { t, lang, setLang } = useI18n();
  const route = useRoute();
  const nav: Route[] = ['analyze', 'guide', 'methodology', 'privacy', ...(donationConfig ? (['donate'] as const) : [])];

  return (
    <div className="app">
      <a className="skip" href="#main">
        {t.nav.analyze}
      </a>
      <header className="header">
        <a className="brand" href={href('analyze')}>
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span>{t.meta.appName}</span>
        </a>
        <nav aria-label="main">
          {nav.map((r) => (
            <a key={r} href={href(r)} aria-current={route === r ? 'page' : undefined}>
              {t.nav[r]}
            </a>
          ))}
        </nav>
        <div className="lang" role="group" aria-label={t.nav.language}>
          {(['it', 'en'] as Lang[]).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      <main id="main">
        {route === 'analyze' && <AnalyzePage />}
        {route === 'guide' && <GuidePage />}
        {route === 'methodology' && <MethodologyPage />}
        {route === 'privacy' && <PrivacyPage />}
        {route === 'donate' && (donationConfig ? <DonatePage config={donationConfig} /> : <AnalyzePage />)}
      </main>
      <footer className="footer">
        <p>{t.footer.disclaimer}</p>
        <p>
          {t.footer.license}{' '}
          <a href={appConfig.repoUrl} rel="noopener noreferrer" target="_blank">
            {t.nav.source}
          </a>
        </p>
      </footer>
    </div>
  );
}
