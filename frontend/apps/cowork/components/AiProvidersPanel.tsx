'use client';

// NASVEN Cowork — AI प्रदाता विन्यास: सूची, जोड़ें/संपादित करें, कनेक्शन जाँच,
// हटाना। कच्ची कुंजी सिर्फ़ password इनपुट से core-api तक जाती है; सूची में
// हमेशा masked hint दिखती है।

import { useRef, useState } from 'react';
import {
  fetchWithTimeout,
  getAccessToken,
  getCoreApiBaseUrl,
  notifySessionExpired,
} from '@/lib/api-client';
import {
  AI_PROVIDERS_UI,
  AiProviderId,
  AiProviderView,
  providerMeta,
  providerModelLabel,
} from '@/lib/ai-providers';

type FieldKey = 'provider' | 'apiKey' | 'model' | 'project' | 'location' | 'region';
type FieldErrors = Partial<Record<FieldKey, string>>;
type Busy = { kind: 'saving' | 'testing' | 'deleting'; provider?: AiProviderId } | null;
interface Feedback {
  kind: 'ok' | 'err';
  text: string;
}

const SLUG_RE = /^[a-z0-9-]{1,40}$/;

async function callAi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const res = await fetchWithTimeout(
    `${getCoreApiBaseUrl()}/cowork${path}`,
    {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...((init.headers as Record<string, string> | undefined) ?? {}),
      },
    },
    45000
  );
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string };
  } | null;
  if (res.status === 401) {
    notifySessionExpired();
    throw new Error('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  return data.data as T;
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : 'कुछ गलत हो गया। कृपया पुनः प्रयास करें।';
}

interface Props {
  providers: AiProviderView[];
  loading: boolean;
  error: string;
  onReload: () => Promise<void>;
}

export default function AiProvidersPanel({ providers, loading, error, onReload }: Props) {
  const [provider, setProvider] = useState<AiProviderId>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [project, setProject] = useState('');
  const [location, setLocation] = useState('');
  const [region, setRegion] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [editing, setEditing] = useState<AiProviderId | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [confirmDelete, setConfirmDelete] = useState<AiProviderId | null>(null);
  const selectRef = useRef<HTMLSelectElement | null>(null);
  const keyRef = useRef<HTMLInputElement | null>(null);

  const meta = providerMeta(provider);
  const existing = providers.find((p) => p.provider === provider) ?? null;

  function resetForm(nextProvider: AiProviderId = provider) {
    const row = providers.find((p) => p.provider === nextProvider) ?? null;
    setProvider(nextProvider);
    setEditing(row ? row.provider : null);
    setApiKey('');
    setModel(row?.model ?? '');
    setProject(row?.project ?? '');
    setLocation(row?.location ?? '');
    setRegion(row?.region ?? '');
    setEnabled(row?.enabled ?? true);
    setIsDefault(row?.isDefault ?? providers.length === 0);
    setFieldErrors({});
  }

  function clearForm(nextProvider: AiProviderId = provider) {
    setProvider(nextProvider);
    setEditing(null);
    setApiKey('');
    setModel('');
    setProject('');
    setLocation('');
    setRegion('');
    setEnabled(true);
    setIsDefault(false);
    setFieldErrors({});
  }

  function handleProviderChange(next: AiProviderId) {
    setFeedback(null);
    resetForm(next);
  }

  function startEdit(row: AiProviderView) {
    setFeedback(null);
    resetForm(row.provider);
    setEditing(row.provider);
    window.setTimeout(() => keyRef.current?.focus(), 0);
  }

  function validate(mode: 'save' | 'test'): FieldErrors {
    const errors: FieldErrors = {};
    const key = apiKey.trim();
    const modelTrim = model.trim();
    const projTrim = project.trim();
    const locTrim = location.trim();
    const regTrim = region.trim();

    if (mode === 'save' && !existing && !key && provider !== 'local_ai') {
      errors.apiKey = 'पहली बार सहेजने के लिए API कुंजी आवश्यक है।';
    } else if (mode === 'test' && !existing && !key && provider !== 'local_ai') {
      errors.apiKey = 'जाँचने के लिए API कुंजी भरिए।';
    }
    if (key.length > 512) errors.apiKey = 'कुंजी 512 अक्षरों से छोटी रखें।';

    if (provider === 'oracle' && !modelTrim) {
      if (mode === 'save' || !existing?.model) {
        errors.model = 'Oracle Cloud AI के लिए मॉडल ID आवश्यक है।';
      }
    }
    if (modelTrim.length > 160) errors.model = 'मॉडल नाम 160 अक्षरों से छोटा रखें।';
    if (projTrim.length > 160) errors.project = 'प्रोजेक्ट नाम 160 अक्षरों से छोटा रखें।';
    if (locTrim && !SLUG_RE.test(locTrim)) {
      errors.location = 'स्थान में केवल अंग्रेज़ी अक्षर, अंक और हाइफ़न चलेंगे।';
    }
    if (regTrim && !SLUG_RE.test(regTrim)) {
      errors.region = 'क्षेत्र में केवल अंग्रेज़ी अक्षर, अंक और हाइफ़न चलेंगे।';
    }
    return errors;
  }

  function payload() {
    const body: Record<string, unknown> = { provider };
    const key = apiKey.trim();
    if (key) body.apiKey = key;
    body.model = model.trim();
    if (meta.fields.includes('project')) body.project = project.trim();
    if (meta.fields.includes('location')) body.location = location.trim();
    if (meta.fields.includes('region')) body.region = region.trim();
    return body;
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setFeedback(null);
    const errors = validate('save');
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setBusy({ kind: 'saving' });
    try {
      const saved = await callAi<AiProviderView>('/ai-providers', {
        method: 'POST',
        body: JSON.stringify({ ...payload(), enabled, isDefault }),
      });
      setFeedback({
        kind: 'ok',
        text: `${providerMeta(saved.provider).label} सहेजा गया — ${providerModelLabel(saved)}।`,
      });
      await onReload();
      // सहेजे गए मानों से फॉर्म रीसेट करें ताकि isDefault जैसी सेटिंग्स भ्रामक रूप से न बदले
      resetForm(saved.provider);
      window.setTimeout(() => selectRef.current?.focus(), 0);
    } catch (err) {
      setFeedback({ kind: 'err', text: errText(err) });
    } finally {
      setBusy(null);
    }
  }

  async function handleTestForm() {
    if (busy) return;
    setFeedback(null);
    const errors = validate('test');
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setBusy({ kind: 'testing' });
    try {
      const res = await callAi<{ ok: boolean; provider: string; model: string }>(
        '/ai-providers/test',
        { method: 'POST', body: JSON.stringify(payload()) }
      );
      setFeedback({
        kind: 'ok',
        text: `कनेक्शन सफल — ${meta.label} (${res.model || meta.defaultModel})।`,
      });
    } catch (err) {
      setFeedback({ kind: 'err', text: errText(err) });
    } finally {
      setBusy(null);
    }
  }

  async function handleTestRow(row: AiProviderView) {
    if (busy) return;
    setFeedback(null);
    setConfirmDelete(null);
    setBusy({ kind: 'testing', provider: row.provider });
    try {
      const res = await callAi<{ ok: boolean; provider: string; model: string }>(
        '/ai-providers/test',
        { method: 'POST', body: JSON.stringify({ provider: row.provider }) }
      );
      setFeedback({
        kind: 'ok',
        text: `कनेक्शन सफल — ${providerMeta(row.provider).label} (${res.model})।`,
      });
    } catch (err) {
      setFeedback({ kind: 'err', text: `${providerMeta(row.provider).label}: ${errText(err)}` });
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete(target: AiProviderId) {
    if (busy) return;
    setFeedback(null);
    setBusy({ kind: 'deleting', provider: target });
    try {
      await callAi<{ deleted: boolean }>(`/ai-providers/${target}`, { method: 'DELETE' });
      setFeedback({ kind: 'ok', text: `${providerMeta(target).label} हटा दिया गया।` });
      setConfirmDelete(null);
      if (editing === target || provider === target) clearForm(provider);
      await onReload();
    } catch (err) {
      setFeedback({ kind: 'err', text: errText(err) });
    } finally {
      setBusy(null);
    }
  }

  const busyAny = busy !== null;
  const fieldError = (key: FieldKey) =>
    fieldErrors[key] ? (
      <p id={`ai-${key}-err`} className="cw-fielderror">
        {fieldErrors[key]}
      </p>
    ) : null;
  const describedBy = (key: FieldKey, extra?: string) =>
    [fieldErrors[key] ? `ai-${key}-err` : '', extra ?? ''].filter(Boolean).join(' ') || undefined;

  return (
    <section className="cw-form cw-mt-16" aria-labelledby="ai-providers-title" aria-busy={busyAny}>
      <div className="cw-between-center cw-gap-wrap">
        <div>
          <h3 id="ai-providers-title">AI प्रदाता</h3>
          <p className="cw-formnote">
            अपनी API कुंजी जोड़िए — वार्तालाप उसी प्रदाता से चलेगा। कुंजी सर्वर पर एन्क्रिप्ट होकर सहेजी
            जाती है और कभी वापस नहीं दिखती।
          </p>
        </div>
        <button
          type="button"
          className="cw-ghost"
          disabled={busyAny || loading}
          onClick={() => void onReload()}
        >
          {loading ? 'लोड हो रहा है…' : 'सूची फिर देखें'}
        </button>
      </div>

      {feedback ? (
        <div
          className={`cw-pfeedback cw-pfeedback-${feedback.kind}`}
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <span aria-hidden="true">{feedback.kind === 'err' ? '!' : '✓'}</span>
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {loading && providers.length === 0 ? (
        <div className="cw-plist" aria-busy="true">
          <span className="cw-sr-only" role="status">
            AI प्रदाता सूची लोड हो रही है…
          </span>
          <div className="cw-skel" aria-hidden="true" />
          <div className="cw-skel" aria-hidden="true" />
        </div>
      ) : error ? (
        <div className="cw-alert" role="alert">
          <span aria-hidden="true">!</span>
          <div>
            <div>सूची लोड नहीं हो सकी: {error}</div>
            <button
              type="button"
              className="cw-ghost cw-mt-8"
              disabled={loading || busyAny}
              onClick={() => void onReload()}
            >
              फिर कोशिश करें
            </button>
          </div>
        </div>
      ) : providers.length === 0 && !loading ? (
        <div className="cw-empty">
          अभी कोई AI प्रदाता नहीं जोड़ा गया। नीचे फ़ॉर्म से पहला प्रदाता जोड़िए।
          <div>
            <button
              type="button"
              className="cw-ghost cw-mt-8"
              onClick={() => selectRef.current?.focus()}
            >
              पहला प्रदाता जोड़ें
            </button>
          </div>
        </div>
      ) : (
        <div className="cw-plist">
          {providers.map((row) => {
            const rm = providerMeta(row.provider);
            const rowTesting = busy?.kind === 'testing' && busy.provider === row.provider;
            const rowDeleting = busy?.kind === 'deleting' && busy.provider === row.provider;
            const confirming = confirmDelete === row.provider;
            return (
              <div key={row.id} className="cw-pitem">
                <div className="cw-pitem-head">
                  <span className="cw-pitem-name">{rm.label}</span>
                  <span className={`cw-badge ${row.enabled ? 'cw-badge-ok' : 'cw-badge-m'}`}>
                    {row.enabled ? 'सक्रिय' : 'बंद'}
                  </span>
                  {row.isDefault ? <span className="cw-badge">डिफ़ॉल्ट</span> : null}
                </div>
                <div className="cw-pitem-meta">
                  मॉडल: <strong>{providerModelLabel(row)}</strong> · कुंजी:{' '}
                  <span className="cw-mono">{row.apiKeyMasked}</span>
                  {row.project ? ` · प्रोजेक्ट: ${row.project}` : ''}
                  {row.location ? ` · स्थान: ${row.location}` : ''}
                  {row.region ? ` · क्षेत्र: ${row.region}` : ''}
                </div>
                <div className="cw-pitem-actions">
                  <button
                    type="button"
                    className="cw-ghost"
                    disabled={busyAny}
                    onClick={() => void handleTestRow(row)}
                  >
                    {rowTesting ? 'जाँच हो रही है…' : 'कनेक्शन जाँचें'}
                  </button>
                  <button
                    type="button"
                    className="cw-ghost"
                    disabled={busyAny}
                    onClick={() => startEdit(row)}
                  >
                    {editing === row.provider ? 'संपादन में' : 'संपादित करें'}
                  </button>
                  {confirming ? (
                    <>
                      <button
                        type="button"
                        className="cw-ghost cw-ghost-danger"
                        disabled={busyAny}
                        onClick={() => void handleDelete(row.provider)}
                      >
                        {rowDeleting ? 'हट रहा है…' : 'पक्का हटाइए'}
                      </button>
                      <button
                        type="button"
                        className="cw-ghost"
                        disabled={busyAny}
                        onClick={() => setConfirmDelete(null)}
                      >
                        रद्द करें
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="cw-ghost cw-ghost-danger"
                      disabled={busyAny}
                      onClick={() => setConfirmDelete(row.provider)}
                    >
                      हटाइए
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <form className="cw-providerform" onSubmit={(e) => void handleSave(e)} noValidate>
        <div className="cw-providerform-head">
          <strong>{editing ? `${meta.label} बदलिए` : 'प्रदाता जोड़ें या बदलें'}</strong>
          {editing ? (
            <button
              type="button"
              className="cw-ghost"
              disabled={busyAny}
              onClick={() => {
                setFeedback(null);
                resetForm(provider);
              }}
            >
              बदलाव रद्द करें
            </button>
          ) : null}
        </div>

        <div className="cw-formrow">
          <label htmlFor="ai-provider">
            प्रदाता
            <select
              id="ai-provider"
              ref={selectRef}
              value={provider}
              aria-invalid={fieldErrors.provider ? true : undefined}
              aria-describedby={describedBy('provider')}
              disabled={busyAny}
              onChange={(e) => handleProviderChange(e.target.value as AiProviderId)}
            >
              {AI_PROVIDERS_UI.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            {fieldError('provider')}
          </label>

          <label htmlFor="ai-model">
            मॉडल {provider === 'oracle' ? '(आवश्यक)' : '(वैकल्पिक)'}
            {provider === 'local_ai' ? (
              <select
                id="ai-model"
                className="cw-input"
                value={model || 'master'}
                aria-describedby="ai-model-note"
                disabled={busyAny}
                onChange={(e) => setModel(e.target.value)}
              >
                <option value="master">Vishtuti Master — text के लिए</option>
                <option value="vach">Vishtuti Vach-HD — speech के लिए</option>
              </select>
            ) : (
              <input
                id="ai-model"
                type="text"
                value={model}
                placeholder={meta.modelPlaceholder}
                autoComplete="off"
                maxLength={160}
                aria-invalid={fieldErrors.model ? true : undefined}
                aria-describedby={describedBy('model', 'ai-model-note')}
                disabled={busyAny}
                onChange={(e) => setModel(e.target.value)}
              />
            )}
            <span id="ai-model-note" className="cw-fieldnote">
              {provider === 'local_ai'
                ? 'दोनों मॉडल हमारे सर्वर पर एक साथ रहते हैं: Master पाठ के लिए, Vach-HD वाचन/ध्वनि के लिए। जो चुनेंगे वही इस प्रदाता के संदेशों में जाएगा।'
                : meta.modelNote}
            </span>
            {fieldError('model')}
          </label>
        </div>

        {meta.fields.length ? (
          <div className="cw-formrow">
            {meta.fields.includes('project') ? (
              <label htmlFor="ai-project">
                प्रोजेक्ट (वैकल्पिक)
                <input
                  id="ai-project"
                  type="text"
                  value={project}
                  placeholder="gcp-project-id"
                  autoComplete="off"
                  maxLength={160}
                  aria-invalid={fieldErrors.project ? true : undefined}
                  aria-describedby={describedBy('project')}
                  disabled={busyAny}
                  onChange={(e) => setProject(e.target.value)}
                />
                {fieldError('project')}
              </label>
            ) : null}
            {meta.fields.includes('location') ? (
              <label htmlFor="ai-location">
                स्थान
                <input
                  id="ai-location"
                  type="text"
                  value={location}
                  placeholder={meta.defaultLocation ?? 'global'}
                  autoComplete="off"
                  maxLength={40}
                  aria-invalid={fieldErrors.location ? true : undefined}
                  aria-describedby={describedBy('location', 'ai-location-note')}
                  disabled={busyAny}
                  onChange={(e) => setLocation(e.target.value)}
                />
                <span id="ai-location-note" className="cw-fieldnote">
                  खाली छोड़ने पर {meta.defaultLocation ?? 'global'} चलेगा।
                </span>
                {fieldError('location')}
              </label>
            ) : null}
            {meta.fields.includes('region') ? (
              <label htmlFor="ai-region">
                क्षेत्र
                <input
                  id="ai-region"
                  type="text"
                  value={region}
                  placeholder={meta.defaultRegion ?? 'us-chicago-1'}
                  autoComplete="off"
                  maxLength={40}
                  aria-invalid={fieldErrors.region ? true : undefined}
                  aria-describedby={describedBy('region', 'ai-region-note')}
                  disabled={busyAny}
                  onChange={(e) => setRegion(e.target.value)}
                />
                <span id="ai-region-note" className="cw-fieldnote">
                  खाली छोड़ने पर {meta.defaultRegion ?? 'us-chicago-1'} चलेगा।
                </span>
                {fieldError('region')}
              </label>
            ) : null}
          </div>
        ) : null}

        {provider === 'local_ai' ? (
          <p className="cw-fieldnote" id="ai-key-note">
            Vishtuti हमारे अपने सर्वर पर चलता है — इसके लिए किसी API कुंजी की आवश्यकता नहीं है।
          </p>
        ) : (
          <label htmlFor="ai-key">
            API कुंजी {existing ? '(बदलने ही भरें)' : ''}
            <input
              id="ai-key"
              ref={keyRef}
              type="password"
              value={apiKey}
              placeholder={existing ? `${existing.apiKeyMasked} — नई कुंजी लिखें` : 'API कुंजी पेस्ट करें'}
              autoComplete="new-password"
              spellCheck={false}
              maxLength={512}
              aria-invalid={fieldErrors.apiKey ? true : undefined}
              aria-describedby={describedBy('apiKey', 'ai-key-note')}
              disabled={busyAny}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <span id="ai-key-note" className="cw-fieldnote">
              {existing
                ? `सहेजी कुंजी ${existing.apiKeyMasked} सुरक्षित है; खाली छोड़ने पर वही रहेगी।`
                : 'कुंजी एन्क्रिप्ट होकर केवल आपके खाते के लिए सहेजी जाती है।'}
            </span>
            {fieldError('apiKey')}
          </label>
        )}

        <div className="cw-togglelist">
          <div className="cw-toggle-row">
            <div className="cw-toggle-copy">
              <span id="ai-enabled-label">प्रदाता सक्रिय रखें</span>
              <span className="cw-fieldnote">बंद होने पर वार्तालाप में यह प्रदाता उपयोग नहीं होगा।</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-labelledby="ai-enabled-label"
              className="cw-togglebtn"
              disabled={busyAny}
              onClick={() => setEnabled((v) => !v)}
            />
          </div>
          <div className="cw-toggle-row">
            <div className="cw-toggle-copy">
              <span id="ai-default-label">डिफ़ॉल्ट प्रदाता बनाएँ</span>
              <span className="cw-fieldnote">एक ही समय में एक डिफ़ॉल्ट रहता है; बाकी सहेजे रहते हैं।</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isDefault}
              aria-labelledby="ai-default-label"
              className="cw-togglebtn"
              disabled={busyAny}
              onClick={() => setIsDefault((v) => !v)}
            />
          </div>
        </div>

        <div className="cw-formactions">
          <button
            type="button"
            className="cw-ghost"
            disabled={busyAny}
            onClick={() => void handleTestForm()}
          >
            {busy?.kind === 'testing' && !busy.provider ? 'जाँच हो रही है…' : 'कनेक्शन जाँचें'}
          </button>
          <button type="submit" className="cw-accent" disabled={busyAny}>
            {busy?.kind === 'saving' ? 'सहेजा जा रहा है…' : editing ? 'बदलाव सहेजें' : 'प्रदाता सहेजें'}
          </button>
        </div>
        <p className="cw-formnote">{meta.tagline}</p>
      </form>
    </section>
  );
}
