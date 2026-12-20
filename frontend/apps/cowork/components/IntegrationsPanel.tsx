'use client';

// NASVEN Cowork — MCP सर्वर और कस्टम API प्रबंधन: जोड़ें, जाँचें, हटाएँ।
// गोपनीय मान केवल password इनपुट से core-api तक जाता है; सूची में mask।

import { useRef, useState } from 'react';
import {
  authTypeLabel,
  callIntegrations,
  CustomApiView,
  IntegrationsData,
  integrationStatusLabel,
  isSafeIntegrationUrl,
  McpServerView,
  MCP_PRESETS,
  McpToolView,
} from '@/lib/integrations';

interface Feedback {
  kind: 'ok' | 'err';
  text: string;
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : 'कुछ गलत हो गया। कृपया पुनः प्रयास करें।';
}

interface Props {
  data: IntegrationsData;
  loading: boolean;
  error: string;
  onReload: () => Promise<void>;
}

type Busy =
  | { kind: 'mcp-save' | 'mcp-test' | 'mcp-delete' | 'api-save' | 'api-test' | 'api-delete' | 'mcp-oauth-start' | 'mcp-oauth-disconnect'; id?: string }
  | null;

export default function IntegrationsPanel({ data, loading, error, onReload }: Props) {
  const [busy, setBusy] = useState<Busy>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  // MCP form
  const [mName, setMName] = useState('');
  const [mUrl, setMUrl] = useState('');
  const [mTransport, setMTransport] = useState('http');
  const [mHeader, setMHeader] = useState('');
  const [mSecret, setMSecret] = useState('');
  const [mOauthId, setMOauthId] = useState('');
  const [mOauthSecret, setMOauthSecret] = useState('');
  const [mErr, setMErr] = useState<Record<string, string>>({});
  const mNameRef = useRef<HTMLInputElement | null>(null);

  // Custom API form
  const [aName, setAName] = useState('');
  const [aUrl, setAUrl] = useState('');
  const [aMethod, setAMethod] = useState('GET');
  const [aAuth, setAAuth] = useState('none');
  const [aKeyName, setAKeyName] = useState('');
  const [aSecret, setASecret] = useState('');
  const [aPath, setAPath] = useState('documents');
  const [aErr, setAErr] = useState<Record<string, string>>({});
  const aNameRef = useRef<HTMLInputElement | null>(null);

  const [mcpTools, setMcpTools] = useState<Record<string, McpToolView[]>>({});
  const busyAny = busy !== null;

  async function handleMcpSave() {
    const errs: Record<string, string> = {};
    if (!mName.trim()) errs.name = 'नाम आवश्यक है';
    if (!mUrl.trim()) errs.url = 'URL आवश्यक है';
    else if (!isSafeIntegrationUrl(mUrl)) errs.url = 'केवल HTTPS URL (लोकलहोस्ट पर HTTP ठीक है)';
    setMErr(errs);
    if (Object.keys(errs).length || busyAny) return;
    setFeedback(null);
    setBusy({ kind: 'mcp-save' });
    try {
      await callIntegrations<McpServerView>('/integrations/mcp', {
        method: 'POST',
        body: JSON.stringify({
          name: mName.trim(),
          url: mUrl.trim(),
          transport: mTransport,
          authHeaderName: mHeader.trim() || undefined,
          authValue: mSecret.trim() || undefined,
          oauthClientId: mOauthId.trim() || undefined,
          oauthClientSecret: mOauthSecret.trim() || undefined,
        }),
      });
      setMName('');
      setMUrl('');
      setMTransport('http');
      setMHeader('');
      setMSecret('');
      setMOauthId('');
      setMOauthSecret('');
      setFeedback({ kind: 'ok', text: 'MCP सर्वर सहेजा गया।' });
      await onReload();
    } catch (e) {
      setFeedback({ kind: 'err', text: errText(e) });
    } finally {
      setBusy(null);
    }
  }

  async function handleMcpOAuthStart(row: McpServerView) {
    if (busyAny) return;
    setFeedback(null);
    setBusy({ kind: 'mcp-oauth-start', id: row.id });
    try {
      const res = await callIntegrations<{ authorizeUrl: string }>(`/integrations/mcp/${row.id}/oauth/start?format=json`, { method: 'POST' });
      if (!res.authorizeUrl.startsWith('https://')) {
        setFeedback({ kind: 'err', text: 'अमान्य authorize URL' });
        return;
      }
      window.location.assign(res.authorizeUrl);
    } catch (e) {
      setFeedback({ kind: 'err', text: errText(e) });
    } finally {
      setBusy(null);
    }
  }

  async function handleMcpOAuthDisconnect(row: McpServerView) {
    if (busyAny) return;
    if (!window.confirm(`"${row.name}" का OAuth कनेक्शन हटाएँ?`)) return;
    setFeedback(null);
    setBusy({ kind: 'mcp-oauth-disconnect', id: row.id });
    try {
      await callIntegrations(`/integrations/mcp/${row.id}/oauth/disconnect`, { method: 'POST' });
      setFeedback({ kind: 'ok', text: `${row.name} OAuth हटा दिया गया।` });
      await onReload();
    } catch (e) {
      setFeedback({ kind: 'err', text: errText(e) });
    } finally {
      setBusy(null);
    }
  }

  async function handleMcpTest(row: McpServerView) {
    if (busyAny) return;
    setFeedback(null);
    setBusy({ kind: 'mcp-test', id: row.id });
    try {
      const res = await callIntegrations<{ status: string; tools: McpToolView[] }>(
        `/integrations/mcp/${row.id}/test`,
        { method: 'POST' }
      );
      setMcpTools((prev) => ({ ...prev, [row.id]: res.tools }));
      setFeedback({
        kind: 'ok',
        text: `${row.name}: जाँच सफल — ${res.tools.length} टूल मिले।`,
      });
      await onReload();
    } catch (e) {
      setFeedback({ kind: 'err', text: `${row.name}: ${errText(e)}` });
      await onReload();
    } finally {
      setBusy(null);
    }
  }

  async function handleMcpDelete(row: McpServerView) {
    if (busyAny) return;
    if (!window.confirm(`MCP सर्वर "${row.name}" हटाएँ?`)) return;
    setFeedback(null);
    setBusy({ kind: 'mcp-delete', id: row.id });
    try {
      await callIntegrations(`/integrations/mcp/${row.id}`, { method: 'DELETE' });
      setFeedback({ kind: 'ok', text: `${row.name} हटा दिया गया।` });
      await onReload();
    } catch (e) {
      setFeedback({ kind: 'err', text: errText(e) });
    } finally {
      setBusy(null);
    }
  }

  async function handleApiSave() {
    const errs: Record<string, string> = {};
    if (!aName.trim()) errs.name = 'नाम आवश्यक है';
    if (!aUrl.trim()) errs.url = 'URL आवश्यक है';
    else if (!isSafeIntegrationUrl(aUrl)) errs.url = 'केवल HTTPS URL (लोकलहोस्ट पर HTTP ठीक है)';
    if ((aAuth === 'header' || aAuth === 'query') && !aKeyName.trim()) {
      errs.keyName = 'हेडर/पैरामीटर का नाम आवश्यक है';
    }
    setAErr(errs);
    if (Object.keys(errs).length || busyAny) return;
    setFeedback(null);
    setBusy({ kind: 'api-save' });
    try {
      await callIntegrations<CustomApiView>('/integrations/apis', {
        method: 'POST',
        body: JSON.stringify({
          name: aName.trim(),
          baseUrl: aUrl.trim(),
          httpMethod: aMethod,
          authType: aAuth,
          authKeyName: aKeyName.trim() || undefined,
          authValue: aSecret.trim() || undefined,
          documentsPath: aPath.trim() || 'documents',
        }),
      });
      setAName('');
      setAUrl('');
      setAKeyName('');
      setASecret('');
      setFeedback({ kind: 'ok', text: 'कस्टम API सहेजा गया।' });
      await onReload();
    } catch (e) {
      setFeedback({ kind: 'err', text: errText(e) });
    } finally {
      setBusy(null);
    }
  }

  async function handleApiTest(row: CustomApiView) {
    if (busyAny) return;
    setFeedback(null);
    setBusy({ kind: 'api-test', id: row.id });
    try {
      const res = await callIntegrations<{ status: string; documentsFound: number }>(
        `/integrations/apis/${row.id}/test`,
        { method: 'POST' }
      );
      setFeedback({
        kind: 'ok',
        text: `${row.name}: जाँच सफल — ${res.documentsFound} दस्तावेज़ मिले।`,
      });
      await onReload();
    } catch (e) {
      setFeedback({ kind: 'err', text: `${row.name}: ${errText(e)}` });
      await onReload();
    } finally {
      setBusy(null);
    }
  }

  async function handleApiDelete(row: CustomApiView) {
    if (busyAny) return;
    if (!window.confirm(`कस्टम API "${row.name}" हटाएँ?`)) return;
    setFeedback(null);
    setBusy({ kind: 'api-delete', id: row.id });
    try {
      await callIntegrations(`/integrations/apis/${row.id}`, { method: 'DELETE' });
      setFeedback({ kind: 'ok', text: `${row.name} हटा दिया गया।` });
      await onReload();
    } catch (e) {
      setFeedback({ kind: 'err', text: errText(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="integrations-title" aria-busy={busyAny || loading}>
      <div className="cw-between-center cw-gap-wrap cw-mt-16">
        <div>
          <h3 id="integrations-title">MCP सर्वर और कस्टम API</h3>
          <p className="cw-formnote">
            जिन सेवाओं के लिए MCP टूल है उन्हें MCP सर्वर से जोड़िए; बाकी के लिए कस्टम HTTP API दीजिए।
            दोनों से ज्ञान आधार में दस्तावेज़ सीधे जोड़े जा सकते हैं। गोपनीय मान एन्क्रिप्ट होकर सहेजे जाते हैं।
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

      {loading && !data.mcpServers.length && !data.customApis.length ? (
        <div className="cw-plist" aria-busy="true">
          <span className="cw-sr-only" role="status">
            संयोजन सूची लोड हो रही है…
          </span>
          <div className="cw-skel" aria-hidden="true" />
        </div>
      ) : error ? (
        <div className="cw-alert" role="alert">
          <span aria-hidden="true">!</span>
          <div>
            <div>संयोजन सूची लोड नहीं हो सकी: {error}</div>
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
      ) : null}

      {/* MCP servers */}
      <div className="cw-grid cw-mt-16">
        <div className="cw-card">
          <h3>MCP सर्वर</h3>
          {data.mcpServers.length === 0 ? (
            <div className="cw-empty">
              अभी कोई MCP सर्वर नहीं जोड़ा गया। नीचे फ़ॉर्म से पहला जोड़िए।
              <div>
                <button
                  type="button"
                  className="cw-ghost cw-mt-8"
                  onClick={() => mNameRef.current?.focus()}
                >
                  पहला MCP सर्वर जोड़ें
                </button>
              </div>
            </div>
          ) : (
            <div className="cw-plist">
              {data.mcpServers.map((row) => {
                const tools = mcpTools[row.id];
                const testing = busy?.kind === 'mcp-test' && busy.id === row.id;
                return (
                  <div key={row.id} className="cw-pitem">
                    <div className="cw-pitem-head">
                      <span className="cw-pitem-name">{row.name}</span>
                      <span className="cw-chip">{integrationStatusLabel(row.lastStatus)}</span>
                    </div>
                    <div className="cw-pitem-meta">
                      {row.url} · {row.transport.toUpperCase()}
                      {row.authValueMasked ? ` · कुंजी ${row.authValueMasked}` : ''}
                      {row.oauthStatus === 'connected' ? ' · OAuth जुड़ा' : row.oauthStatus === 'pending' ? ' · OAuth लंबित' : ''}
                    </div>
                    <div className="cw-pitem-actions">
                      <button
                        type="button"
                        className="cw-ghost"
                        disabled={busyAny}
                        onClick={() => void handleMcpTest(row)}
                      >
                        {testing ? 'जाँच हो रही है…' : 'जाँचिए'}
                      </button>
                      <button
                        type="button"
                        className="cw-ghost"
                        disabled={busyAny}
                        onClick={() => void (row.oauthStatus === 'connected' ? handleMcpOAuthDisconnect(row) : handleMcpOAuthStart(row))}
                      >
                        {row.oauthStatus === 'connected' ? 'OAuth हटाएँ' : 'OAuth जोड़ें'}
                      </button>
                      <button
                        type="button"
                        className="cw-ghost cw-ghost-danger"
                        disabled={busyAny}
                        onClick={() => void handleMcpDelete(row)}
                      >
                        हटाइए
                      </button>
                    </div>
                    {tools ? (
                      <div className="cw-formnote">
                        {tools.length === 0
                          ? 'कोई टूल रिपोर्ट नहीं हुआ।'
                          : `टूल: ${tools.map((t) => t.name).join(', ')}`}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          <hr className="cw-sep" />
          <div className="cw-form">
            <label className="cw-field" htmlFor="mcp-name">
              नाम
              <input
                id="mcp-name"
                ref={mNameRef}
                type="text"
                className="cw-input"
                placeholder="जैसे कंपनी दस्तावेज़ MCP"
                value={mName}
                aria-invalid={Boolean(mErr.name) || undefined}
                aria-describedby={mErr.name ? 'mcp-name-err' : undefined}
                onChange={(e) => setMName(e.target.value)}
              />
              {mErr.name ? (
                <span id="mcp-name-err" className="cw-fielderror">
                  {mErr.name}
                </span>
              ) : null}
            </label>
            <label className="cw-field" htmlFor="mcp-url">
              सर्वर URL
              <input
                id="mcp-url"
                type="url"
                className="cw-input"
                placeholder="https://mcp.example.com/rpc"
                value={mUrl}
                aria-invalid={Boolean(mErr.url) || undefined}
                aria-describedby={mErr.url ? 'mcp-url-err' : 'mcp-url-note'}
                onChange={(e) => setMUrl(e.target.value)}
              />
              {mErr.url ? (
                <span id="mcp-url-err" className="cw-fielderror">
                  {mErr.url}
                </span>
              ) : (
                <span id="mcp-url-note" className="cw-fieldnote">
                  Streamable HTTP पता; लोकलहोस्ट के अलावा केवल HTTPS।
                </span>
              )}
            </label>
            <label className="cw-field" htmlFor="mcp-transport">
              ट्रांसपोर्ट
              <select
                id="mcp-transport"
                className="cw-select"
                value={mTransport}
                onChange={(e) => setMTransport(e.target.value)}
              >
                <option value="http">HTTP (Streamable)</option>
                <option value="sse">SSE</option>
              </select>
            </label>
            <label className="cw-field" htmlFor="mcp-header">
              प्रमाणीकरण हेडर (वैकल्पिक)
              <input
                id="mcp-header"
                type="text"
                className="cw-input"
                placeholder="जैसे Authorization"
                value={mHeader}
                onChange={(e) => setMHeader(e.target.value)}
              />
            </label>
            <label className="cw-field" htmlFor="mcp-secret">
              प्रमाणीकरण मान (वैकल्पिक)
              <input
                id="mcp-secret"
                type="password"
                autoComplete="off"
                className="cw-input"
                placeholder="टोकन — एन्क्रिप्ट होकर सहेजा जाएगा"
                value={mSecret}
                onChange={(e) => setMSecret(e.target.value)}
              />
            </label>
            <label className="cw-field" htmlFor="mcp-oauth-id">
              OAuth Client ID (वैकल्पिक — OAuth वाले MCP servers के लिए)
              <input
                id="mcp-oauth-id"
                type="text"
                className="cw-input"
                placeholder="खाली = dynamic registration कोशिश होगी"
                value={mOauthId}
                onChange={(e) => setMOauthId(e.target.value)}
              />
            </label>
            <label className="cw-field" htmlFor="mcp-oauth-secret">
              OAuth Client Secret (वैकल्पिक)
              <input
                id="mcp-oauth-secret"
                type="password"
                autoComplete="off"
                className="cw-input"
                placeholder="एन्क्रिप्ट होकर सहेजा जाएगा"
                value={mOauthSecret}
                onChange={(e) => setMOauthSecret(e.target.value)}
              />
            </label>
            <div className="cw-formactions">
              <button
                type="button"
                className="cw-accent"
                disabled={busyAny}
                onClick={() => void handleMcpSave()}
              >
                {busy?.kind === 'mcp-save' ? 'सहेजा जा रहा है…' : 'MCP सर्वर सहेजिए'}
              </button>
            </div>
            <hr className="cw-sep" />
            <div className="cw-form">
              <h4>तैयार MCP presets</h4>
              {MCP_PRESETS.map((preset) => (
                <div key={preset.id} className="cw-pitem">
                  <div className="cw-pitem-head">
                    <span className="cw-pitem-name">{preset.name}</span>
                  </div>
                  <div className="cw-pitem-meta">{preset.note}</div>
                  {preset.url ? (
                    <div className="cw-pitem-actions">
                      <button
                        type="button"
                        className="cw-ghost"
                        onClick={() => { setMUrl(preset.url as string); mNameRef.current?.focus(); }}
                      >
                        यह URL इस्तेमाल करें
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Custom APIs */}
        <div className="cw-card">
          <h3>कस्टम API</h3>
          {data.customApis.length === 0 ? (
            <div className="cw-empty">
              अभी कोई कस्टम API नहीं जोड़ा गया। जिस सेवा का MCP नहीं है, उसका HTTP API यहाँ जोड़िए।
              <div>
                <button
                  type="button"
                  className="cw-ghost cw-mt-8"
                  onClick={() => aNameRef.current?.focus()}
                >
                  पहला कस्टम API जोड़ें
                </button>
              </div>
            </div>
          ) : (
            <div className="cw-plist">
              {data.customApis.map((row) => {
                const testing = busy?.kind === 'api-test' && busy.id === row.id;
                return (
                  <div key={row.id} className="cw-pitem">
                    <div className="cw-pitem-head">
                      <span className="cw-pitem-name">{row.name}</span>
                      <span className="cw-chip">{integrationStatusLabel(row.lastStatus)}</span>
                    </div>
                    <div className="cw-pitem-meta">
                      {row.httpMethod} {row.url} · {authTypeLabel(row.authType)}
                      {row.authValueMasked ? ` ${row.authValueMasked}` : ''} · पथ {row.documentsPath}
                    </div>
                    <div className="cw-pitem-actions">
                      <button
                        type="button"
                        className="cw-ghost"
                        disabled={busyAny}
                        onClick={() => void handleApiTest(row)}
                      >
                        {testing ? 'जाँच हो रही है…' : 'जाँचिए'}
                      </button>
                      <button
                        type="button"
                        className="cw-ghost cw-ghost-danger"
                        disabled={busyAny}
                        onClick={() => void handleApiDelete(row)}
                      >
                        हटाइए
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <hr className="cw-sep" />
          <div className="cw-form">
            <label className="cw-field" htmlFor="api-name">
              नाम
              <input
                id="api-name"
                ref={aNameRef}
                type="text"
                className="cw-input"
                placeholder="जैसे दस्तावेज़ सेवा API"
                value={aName}
                aria-invalid={Boolean(aErr.name) || undefined}
                aria-describedby={aErr.name ? 'api-name-err' : undefined}
                onChange={(e) => setAName(e.target.value)}
              />
              {aErr.name ? (
                <span id="api-name-err" className="cw-fielderror">
                  {aErr.name}
                </span>
              ) : null}
            </label>
            <label className="cw-field" htmlFor="api-url">
              एंडपॉइंट URL
              <input
                id="api-url"
                type="url"
                className="cw-input"
                placeholder="https://docs.example.com/api/documents"
                value={aUrl}
                aria-invalid={Boolean(aErr.url) || undefined}
                aria-describedby={aErr.url ? 'api-url-err' : 'api-url-note'}
                onChange={(e) => setAUrl(e.target.value)}
              />
              {aErr.url ? (
                <span id="api-url-err" className="cw-fielderror">
                  {aErr.url}
                </span>
              ) : (
                <span id="api-url-note" className="cw-fieldnote">
                  लोकलहोस्ट के अलावा केवल HTTPS; प्राइवेट नेटवर्क नहीं।
                </span>
              )}
            </label>
            <label className="cw-field" htmlFor="api-method">
              HTTP विधि
              <select
                id="api-method"
                className="cw-select"
                value={aMethod}
                onChange={(e) => setAMethod(e.target.value)}
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
              </select>
            </label>
            <label className="cw-field" htmlFor="api-auth">
              प्रमाणीकरण
              <select
                id="api-auth"
                className="cw-select"
                value={aAuth}
                onChange={(e) => setAAuth(e.target.value)}
              >
                <option value="none">कोई नहीं</option>
                <option value="bearer">Bearer टोकन</option>
                <option value="header">कस्टम हेडर</option>
                <option value="query">क्वेरी पैरामीटर</option>
              </select>
            </label>
            {aAuth === 'header' || aAuth === 'query' ? (
              <label className="cw-field" htmlFor="api-keyname">
                {aAuth === 'header' ? 'हेडर का नाम' : 'क्वेरी पैरामीटर का नाम'}
                <input
                  id="api-keyname"
                  type="text"
                  className="cw-input"
                  placeholder={aAuth === 'header' ? 'X-API-Key' : 'api_key'}
                  value={aKeyName}
                  aria-invalid={Boolean(aErr.keyName) || undefined}
                  aria-describedby={aErr.keyName ? 'api-keyname-err' : undefined}
                  onChange={(e) => setAKeyName(e.target.value)}
                />
                {aErr.keyName ? (
                  <span id="api-keyname-err" className="cw-fielderror">
                    {aErr.keyName}
                  </span>
                ) : null}
              </label>
            ) : null}
            {aAuth !== 'none' ? (
              <label className="cw-field" htmlFor="api-secret">
                गोपनीय मान
                <input
                  id="api-secret"
                  type="password"
                  autoComplete="off"
                  className="cw-input"
                  placeholder="टोकन/कुंजी — एन्क्रिप्ट होकर सहेजी जाएगी"
                  value={aSecret}
                  onChange={(e) => setASecret(e.target.value)}
                />
              </label>
            ) : null}
            <label className="cw-field" htmlFor="api-path">
              दस्तावेज़ सूची का पथ
              <input
                id="api-path"
                type="text"
                className="cw-input"
                placeholder="documents"
                value={aPath}
                aria-describedby="api-path-note"
                onChange={(e) => setAPath(e.target.value)}
              />
              <span id="api-path-note" className="cw-fieldnote">
                JSON में सूची कहाँ है — जैसे <code>documents</code> या <code>data.items</code>। प्रत्येक में{' '}
                <code>title</code> और <code>content</code>/<code>body</code> हो।
              </span>
            </label>
            <div className="cw-formactions">
              <button
                type="button"
                className="cw-accent"
                disabled={busyAny}
                onClick={() => void handleApiSave()}
              >
                {busy?.kind === 'api-save' ? 'सहेजा जा रहा है…' : 'कस्टम API सहेजिए'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
