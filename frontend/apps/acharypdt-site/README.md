# आचार्य पंडित धीरेन्द्र त्रिपाठी — आधिकारिक वेबसाइट

आचार्य पंडित धीरेन्द्र त्रिपाठी (वैदिक ज्योतिषाचार्य एवं खगोलीय गणितज्ञ) की आधिकारिक
वेबसाइट। यह एक Vite + React साइट है जिसे Cloudflare Worker (static assets) पर `www.acharypdt.com` के लिए
तैनात किया जाता है।

## विषय-वस्तु

- वैदिक ज्योतिष, खगोलीय गणना और आध्यात्मिक मार्गदर्शन का परिचय
- सेवाएँ — कुंडली विश्लेषण, परामर्श, मुहूर्त, वास्तु, विवाह मिलान, वार्षिक फल
- परामर्श बुकिंग NASVEN central API (`/api/v1/astrology/consultations`, `sourceChannel: acharypdt`) से उसी `astrology_appointments` डेटाबेस में दर्ज होती है जो astrology साइट (`astrology.nasven.com`) उपयोग करती है — दोनों साइटों का appointment कैलेंडर एक ही है, और पुष्टि astrology साइट के `/consult/manage` एडमिन पृष्ठ पर होती है। पुराना स्थानीय SQLite सर्वर (`acharya.db`) हटा दिया गया है; WhatsApp संपर्क विकल्प के रूप में बना है
- नव संस्कृतम् (.ns) तकनीकी पहल
- संस्थागत जानकारी — नवसंगणक मल्टीवेंचर्स (OPC) प्रा. लि., CIN `U62011MP2026OPC087708`

## स्थानीय विकास

```bash
npm install
npm run dev        # http://localhost:3000 (Vite; बुकिंग के लिए core API :3000 पर चल रहा हो तो localhost अपने आप उसी से जुड़ता है)
npm run build      # dist/ बनाता है
npm run preview    # production build का पूर्वावलोकन
npm run lint       # TypeScript जाँच
```

API base बदलना हो तो `.env.example` देखें (`VITE_NASVEN_API_BASE_URL`)। Production में डिफ़ॉल्ट `https://api.nasven.com/api/v1/astrology` है।

## तैनाती

`.github/workflows/deploy-acharypdt-worker.yml` के माध्यम से `main` पर push करने पर
Cloudflare Worker `nasven-web-acharypdt-site` पर तैनाती होती है (`wrangler.jsonc` में
static assets + SPA fallback)। सभी frontends Workers पर रहते हैं; backend ही हमारे
server (VPS) पर रहता है।

## संपर्क

- फोन/WhatsApp: +91 96695 09952
- ईमेल: info@acharypdt.com
- पता: यज्ञ आश्रम, वार्ड नं. 02, गिंदौरहाट, ब्यावरा, राजगढ़, मध्य प्रदेश – 465677
