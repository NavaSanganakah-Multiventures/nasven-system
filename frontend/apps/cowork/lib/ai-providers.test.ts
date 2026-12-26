// NASVEN Cowork — AI प्रदाता UI मेटाडेटा टेस्ट (शुद्ध टाइपस्क्रिप्ट, कोई DOM नहीं)
import {
  AI_PROVIDERS_UI,
  activeAiProvider,
  AiProviderId,
  AiProviderView,
  providerChipLabel,
  providerMeta,
  providerModelLabel,
  pruneSelectedAiProvider,
  selectableAiProviders,
} from './ai-providers';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`[PASS] ${message}`);
}

const sampleRows: AiProviderView[] = [
  {
    id: '1',
    provider: 'groq',
    apiKeyMasked: '••••9f2c',
    model: 'llama-3.3-70b-versatile',
    project: null,
    location: null,
    region: null,
    enabled: true,
    isDefault: true,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: '2',
    provider: 'oracle',
    apiKeyMasked: '••••abcd',
    model: 'cohere.command-r-plus',
    project: null,
    location: null,
    region: 'us-chicago-1',
    enabled: true,
    isDefault: false,
    createdAt: '2026-12-02T00:00:00Z',
    updatedAt: '2026-12-02T00:00:00Z',
  },
];

// 1. सभी सात प्रदाता रिपोर्ट होते हैं (local_ai सहित)
assert(AI_PROVIDERS_UI.length === 7, 'सात प्रदाता रिपोर्ट होते हैं');
const ids = AI_PROVIDERS_UI.map((p) => p.id);
assert(ids.includes('sarvam'), 'Sarvam मौजूद है');
assert(ids.includes('vertex'), 'Vertex मौजूद है');
assert(ids.includes('oracle'), 'Oracle मौजूद है');
assert(ids.includes('groq'), 'Groq मौजूद है');
assert(ids.includes('opencode'), 'OpenCode मौजूद है');
assert(providerMeta('opencode').modelNote.includes('शुल्क'), 'OpenCode external API cost caveat is visible');
assert(ids.includes('gemini'), 'Gemini मौजूद है');
assert(ids.includes('local_ai'), 'local_ai (Vishtuti) मौजूद है');

// 2. providerMeta सही मेटाडेटा लौटाता है
const geminiMeta = providerMeta('gemini');
assert(geminiMeta.label === 'Gemini (Google AI Studio)', 'Gemini लेबल सही है');
assert(geminiMeta.defaultModel === 'gemini-3.5-flash-lite', 'Gemini डिफ़ॉल्ट मॉडल सही है');
assert(geminiMeta.fields.length === 0, 'Gemini के कोई अतिरिक्त फ़ील्ड नहीं हैं');

const oracleMeta = providerMeta('oracle');
assert(oracleMeta.fields.includes('region'), 'Oracle में रीजन फ़ील्ड है');
assert(oracleMeta.defaultRegion === 'us-chicago-1', 'Oracle डिफ़ॉल्ट रीजन सही है');

const vertexMeta = providerMeta('vertex');
assert(vertexMeta.fields.includes('project'), 'Vertex में प्रोजेक्ट फ़ील्ड है');
assert(vertexMeta.fields.includes('location'), 'Vertex में लोकेशन फ़ील्ड है');

// 3. अज्ञात प्रदाता के लिए फॉलबैक (पहला प्रदाता)
const fallback = providerMeta('unknown' as AiProviderId);
assert(fallback.id === 'gemini', 'अज्ञात प्रदाता के लिए फॉलबैक Gemini है');

// 4. providerModelLabel — मॉडल प्राथमिकता
assert(
  providerModelLabel({ provider: 'groq', model: 'custom-model' }) === 'custom-model',
  'कस्टम मॉडल नाम उपयोग होता है'
);
assert(
  providerModelLabel({ provider: 'groq', model: '' }) === 'llama-3.3-70b-versatile',
  'खाली मॉडल पर डिफ़ॉल्ट उपयोग होता है'
);

// 5. providerChipLabel — छोटा चिप
assert(
  providerChipLabel({ provider: 'groq', model: 'llama-3.3-70b-versatile' }) ===
    'Groq · llama-3.3-70b-versatile',
  'चिप लेबल सही फॉर्मैट में है'
);

// 6. activeAiProvider — सक्षम + डिफ़ॉल्ट प्राथमिकता
const active = activeAiProvider(sampleRows);
assert(active?.provider === 'groq', 'सक्षम + डिफ़ॉल्ट प्रदाता सक्रिय है');

// 7. कोई डिफ़ॉल्ट नहीं — पहला सक्षम
const noDefault = [
  { ...sampleRows[0], isDefault: false },
  { ...sampleRows[1], isDefault: false },
];
const activeNoDefault = activeAiProvider(noDefault);
assert(activeNoDefault?.provider === 'groq', 'कोई डिफ़ॉल्ट नहीं होने पर पहला सक्षम सक्रिय है');

// 8. सभी बंद — नल
const allDisabled = sampleRows.map((r) => ({ ...r, enabled: false }));
assert(activeAiProvider(allDisabled) === null, 'सभी बंद होने पर नल लौटता है');

// 9. M10d: dropdown केवल सक्षम प्रदाता दिखाता है; stale selection prune होता है
const selectable = selectableAiProviders(sampleRows);
assert(selectable.length === 2 && selectable.every((p) => p.enabled), 'selectableAiProviders केवल सक्षम rows देता है');
assert(pruneSelectedAiProvider('groq', sampleRows) === 'groq', 'सक्षम चुना प्रदाता बना रहता है');
assert(pruneSelectedAiProvider('vertex', sampleRows) === '', 'list में न मौजूद प्रदाता prune होकर default बनता है');
const withDisabled = sampleRows.map((p) => (p.provider === 'groq' ? { ...p, enabled: false } : p));
assert(pruneSelectedAiProvider('groq', withDisabled) === '', 'अभी-अभी बंद किया प्रदाता prune होता है');
assert(pruneSelectedAiProvider('', sampleRows) === '', 'खाली selection अपरिवर्तित रहता है');

console.log('\nसभी ai-providers टेस्ट पास हुए।');
