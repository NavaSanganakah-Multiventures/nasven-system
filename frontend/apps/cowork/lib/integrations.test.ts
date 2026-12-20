// NASVEN Cowork — integrations UI मेटाडेटा टेस्ट (शुद्ध टाइपस्क्रिप्ट, कोई DOM नहीं)
import {
  authTypeLabel,
  DOC_SOURCE_OPTIONS,
  docSourceLabel,
  docSourceTone,
  integrationStatusLabel,
  isSafeIntegrationUrl,
} from './integrations';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`[PASS] ${message}`);
}

// 1. URL सुरक्षा नियम (backend के समान)
assert(isSafeIntegrationUrl('https://mcp.example.com/rpc'), 'HTTPS URL स्वीकार्य');
assert(isSafeIntegrationUrl('http://localhost:8080/mcp'), 'लोकलहोस्ट HTTP स्वीकार्य');
assert(isSafeIntegrationUrl('http://127.0.0.1:9000/api'), '127.0.0.1 HTTP स्वीकार्य');
assert(!isSafeIntegrationUrl('http://mcp.example.com/rpc'), 'दूरस्थ HTTP अस्वीकार्य');
assert(!isSafeIntegrationUrl('https://user:pass@example.com/x'), 'URL में credentials अस्वीकार्य');
assert(!isSafeIntegrationUrl('not a url'), 'अमान्य URL अस्वीकार्य');
assert(!isSafeIntegrationUrl('ftp://example.com/file'), 'गैर-HTTP प्रोटोकॉल अस्वीकार्य');
// निजी/मेटाडेटा होस्ट (backend के समान) क्लाइंट पर ही रुकें
assert(!isSafeIntegrationUrl('https://169.254.169.254/latest/meta-data'), 'cloud metadata IP अस्वीकार्य');
assert(!isSafeIntegrationUrl('https://10.0.0.5/api'), '10.x निजी IP अस्वीकार्य');
assert(!isSafeIntegrationUrl('https://192.168.1.10/api'), '192.168 निजी IP अस्वीकार्य');
assert(!isSafeIntegrationUrl('https://[::1]:8080/x'), 'IPv6 लूपबैक HTTPS पर भी अस्वीकार्य');

// 2. स्थिति लेबल
assert(integrationStatusLabel('ok') === 'जाँच सफल', 'ok स्थिति लेबल');
assert(integrationStatusLabel('error') === 'जाँच विफल', 'error स्थिति लेबल');
assert(integrationStatusLabel(null) === 'अभी जाँचा नहीं', 'null स्थिति लेबल');

// 3. दस्तावेज़ स्रोत
assert(docSourceLabel('manual') === 'स्वयं लिखा', 'manual स्रोत लेबल');
assert(docSourceLabel('url') === 'URL', 'url स्रोत लेबल');
assert(docSourceLabel('custom_api') === 'कस्टम API', 'custom_api स्रोत लेबल');
assert(docSourceLabel('mcp') === 'MCP', 'mcp स्रोत लेबल');
assert(docSourceLabel('zoho') === 'ज़ोहो', 'zoho स्रोत लेबल');
assert(docSourceLabel(null) === 'स्वयं लिखा', 'अज्ञात स्रोत का फ़ॉलबैक');
assert(docSourceTone('manual') === 'muted', 'manual muted टोन');
assert(docSourceTone('mcp') === 'ok', 'mcp ok टोन');

// 4. auth प्रकार लेबल
assert(authTypeLabel('none') === 'कोई नहीं', 'none auth लेबल');
assert(authTypeLabel('bearer') === 'Bearer टोकन', 'bearer auth लेबल');
assert(authTypeLabel('header') === 'कस्टम हेडर', 'header auth लेबल');
assert(authTypeLabel('query') === 'क्वेरी पैरामीटर', 'query auth लेबल');

// 5. स्रोत विकल्प सूची
const ids = DOC_SOURCE_OPTIONS.map((o) => o.id);
assert(
  ids.length === 6 && ['manual', 'url', 'custom_api', 'mcp', 'zoho', 'connector'].every((id) => ids.includes(id as never)),
  'सभी छह दस्तावेज़ स्रोत विकल्प मौजूद'
);

console.log('\nIntegrations UI: सभी टेस्ट पास');
