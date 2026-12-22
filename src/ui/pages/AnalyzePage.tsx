import { useRef, useState, type FormEvent } from 'react';
import { appConfig } from '../../config/app';
import { analyze } from '../../core/engine/analyze';
import { EsploraDataSource } from '../../core/datasource/esplora';
import { DataSourceError } from '../../core/datasource/types';
import { parseInput, type InputErrorCode } from '../../core/input/parseInput';
import type { AnalysisResult } from '../../core/model';
import { useI18n } from '../../i18n';
import { ResultView } from '../components/ResultView';

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'inputError'; code: InputErrorCode }
  | { kind: 'sourceError'; code: keyof ReturnType<typeof useI18n>['t']['sourceErrors'] }
  | { kind: 'done'; result: AnalysisResult };

// One data source for the whole app. Swapping provider = swapping this line (see docs/adr/0002).
const source = new EsploraDataSource({
  baseUrl: appConfig.esploraApiUrl,
  explorerUrl: appConfig.explorerUrl,
  name: appConfig.providerName,
});

export function AnalyzePage() {
  const { t } = useI18n();
  const [value, setValue] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const abortRef = useRef<AbortController | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseInput(value);
    if (!parsed.ok) {
      // Never keep a suspected secret on screen.
      if (parsed.error === 'SECRET_DETECTED') setValue('');
      // An xpub is privacy-sensitive: do not leave it on screen either.
      if (parsed.error === 'XPUB_NOT_SUPPORTED_YET' || parsed.error === 'DESCRIPTOR_NOT_SUPPORTED_YET') setValue('');
      setState({ kind: 'inputError', code: parsed.error });
      return;
    }
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setState({ kind: 'loading' });
    try {
      const result = await analyze(parsed.target, source, { signal: ac.signal });
      if (!ac.signal.aborted) setState({ kind: 'done', result });
    } catch (err) {
      const code = err instanceof DataSourceError ? err.code : 'UNKNOWN';
      setState({ kind: 'sourceError', code });
    }
  }

  return (
    <section className="page">
      <h1 className="tagline">{t.meta.tagline}</h1>
      <p className="lead">{t.home.intro}</p>
      <form className="analyze-form" onSubmit={onSubmit} noValidate>
        <label htmlFor="addr">{t.home.label}</label>
        <div className="row">
          <input
            id="addr"
            name="addr"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t.home.placeholder}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            inputMode="text"
            maxLength={300}
          />
          {state.kind === 'loading' ? (
            <button type="button" className="secondary" onClick={() => abortRef.current?.abort()}>
              {t.home.cancel}
            </button>
          ) : (
            <button type="submit">{t.home.analyze}</button>
          )}
        </div>
        <p className="notice" role="note">
          {t.home.privacyNotice}
        </p>
        <p className="muted small">{t.home.walletModeSoon}</p>
      </form>

      <div aria-live="polite">
        {state.kind === 'loading' && <p className="loading">{t.home.loading}</p>}
        {state.kind === 'inputError' && (
          <p className={state.code === 'SECRET_DETECTED' ? 'alert danger' : 'alert'}>{t.inputErrors[state.code]}</p>
        )}
        {state.kind === 'sourceError' && <p className="alert">{t.sourceErrors[state.code]}</p>}
        {state.kind === 'done' && <ResultView result={state.result} />}
      </div>
    </section>
  );
}
