// NASVEN Cowork — AI प्रदाता UI मेटाडेटा (core-api /cowork/ai-providers के अनुरूप)।
// कुंजी कभी यहाँ नहीं आती — API केवल mask दिखाती है।

export type AiProviderId = 'sarvam' | 'vertex' | 'oracle' | 'groq' | 'opencode' | 'gemini' | 'local_ai';

export interface AiProviderView {
  id: string;
  provider: AiProviderId;
  apiKeyMasked: string;
  model: string;
  project: string | null;
  location: string | null;
  region: string | null;
  enabled: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AiProviderMeta {
  id: AiProviderId;
  label: string;
  tagline: string;
  defaultModel: string;
  modelPlaceholder: string;
  modelNote: string;
  fields: Array<'project' | 'location' | 'region'>;
  defaultLocation?: string;
  defaultRegion?: string;
}

export const AI_PROVIDERS_UI: AiProviderMeta[] = [
  {
    id: 'gemini',
    label: 'Gemini (Google AI Studio)',
    tagline: 'सीधी Gemini API कुंजी से — डिफ़ॉल्ट मॉडल जेमिनी 3.5 फ़्लैश लाइट।',
    defaultModel: 'gemini-3.5-flash-lite',
    modelPlaceholder: 'gemini-3.5-flash-lite',
    modelNote: 'खाली छोड़ने पर डिफ़ॉल्ट मॉडल चलेगा।',
    fields: [],
  },
  {
    id: 'vertex',
    label: 'Vertex AI (Google Cloud)',
    tagline: 'Vertex AI कुंजी, प्रोजेक्ट और स्थान के साथ।',
    defaultModel: 'gemini-3.5-flash-lite',
    modelPlaceholder: 'gemini-3.5-flash-lite',
    modelNote: 'प्रोजेक्ट वैकल्पिक है; स्थान खाली छोड़ने पर global चलेगा।',
    fields: ['project', 'location'],
    defaultLocation: 'global',
  },
  {
    id: 'sarvam',
    label: 'Sarvam AI',
    tagline: 'सर्वम की कुंजी से — डिफ़ॉल्ट मॉडल sarvam-105b।',
    defaultModel: 'sarvam-105b',
    modelPlaceholder: 'sarvam-105b',
    modelNote: 'खाली छोड़ने पर डिफ़ॉल्ट मॉडल चलेगा।',
    fields: [],
  },
  {
    id: 'oracle',
    label: 'Oracle Cloud AI',
    tagline: 'OCI Generative AI — क्षेत्र और मॉडल ID आवश्यक।',
    defaultModel: '',
    modelPlaceholder: 'OCI मॉडल ID लिखें',
    modelNote: 'Oracle में मॉडल ID लिखना अनिवार्य है।',
    fields: ['region'],
    defaultRegion: 'us-chicago-1',
  },
  {
    id: 'groq',
    label: 'Groq',
    tagline: 'Groq की कुंजी से — डिफ़ॉल्ट मॉडल llama-3.3-70b-versatile।',
    defaultModel: 'llama-3.3-70b-versatile',
    modelPlaceholder: 'llama-3.3-70b-versatile',
    modelNote: 'खाली छोड़ने पर डिफ़ॉल्ट मॉडल चलेगा।',
    fields: [],
  },
  {
    id: 'opencode',
    label: 'OpenCode Zen',
    tagline: 'OpenCode Console की कुंजी से — केवल बाहरी API के लिए अनुमत मॉडल।',
    defaultModel: 'big-pickle',
    modelPlaceholder: 'big-pickle',
    modelNote: 'खाली छोड़ने पर big-pickle चुना जाएगा, लेकिन मुफ्त chat मॉडल केवल OpenCode के अंदर उपलब्ध हैं। बाहरी API के लिए अनुमत मॉडल ID भरें; सशुल्क मॉडल पर शुल्क लग सकता है।',
    fields: [],
  },
  {
    id: 'local_ai',
    label: 'Vishtuti (स्वयं-होस्टेड)',
    tagline: 'हमारे अपने सर्वर पर चलने वाले दो मॉडल — Master (पाठ) और Vach-HD (वाचन) — किसी कुंजी की ज़रूरत नहीं।',
    defaultModel: 'master',
    modelPlaceholder: 'master',
    modelNote: 'Master पाठ के लिए, Vach-HD वाचन के लिए।',
    fields: [],
  },
];

export function providerMeta(id: string): AiProviderMeta {
  return AI_PROVIDERS_UI.find((p) => p.id === id) ?? AI_PROVIDERS_UI[0];
}

/** List/header chip के लिए भरोसेमंद दिखावटी मॉडल नाम। */
export function providerModelLabel(row: Pick<AiProviderView, 'provider' | 'model'>): string {
  const meta = providerMeta(row.provider);
  return row.model || meta.defaultModel || 'मॉडल सेट करें';
}

/** छोटा चिप लेबल: "Gemini · gemini-3.5-flash-lite"। */
export function providerChipLabel(row: Pick<AiProviderView, 'provider' | 'model'>): string {
  return `${providerMeta(row.provider).label.split(' (')[0]} · ${providerModelLabel(row)}`;
}

/** सक्रिय (सक्षम + डिफ़ॉल्ट) प्रदाता; नहीं तो पहला सक्षम। */
export function activeAiProvider(rows: AiProviderView[]): AiProviderView | null {
  return (
    rows.find((p) => p.enabled && p.isDefault) ??
    rows.find((p) => p.enabled) ??
    null
  );
}

/** केवल सक्षम प्रदाता — chat model dropdown में यही दिखने चाहिए (M10d):
 *  disabled/deleted row चुना दिखाना backend के explicit reject से
 *  टकराता है और UI में ग़लत प्रदाता का भ्रम देता है। */
export function selectableAiProviders(rows: AiProviderView[]): AiProviderView[] {
  return rows.filter((p) => p.enabled);
}

/** Selection prune: चुना प्रदाता अब सक्षम सूची में न हो (बंद/हटाया गया)
 *  तो खाली (default) पर लौटें, stale value कभी send न हो। */
export function pruneSelectedAiProvider(selected: string, rows: AiProviderView[]): string {
  if (!selected) return selected;
  return selectableAiProviders(rows).some((p) => p.provider === selected) ? selected : '';
}
