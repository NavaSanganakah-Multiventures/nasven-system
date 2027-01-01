# White-Label Subdomain डिज़ाइन — ज्योतिषियों के लिए

> उद्देश्य: हर ज्योतिषी को उसकी अपनी वेबसाइट जैसा अनुभव देना, बिना हर ग्राहक के लिए अलग वेबसाइट बनाए। एक ही प्रणाली, हर ज्योतिषी का अपना subdomain (जैसे `naam.nasven.com`), पीछे साझा कुंडली-गणना (ग्रहलाघव) और रिपोर्ट इंजन।

## 1. डिज़ाइन सिद्धांत

- **एक codebase, अनेक tenant** — प्रति-ग्राहक fork या अलग deployment नहीं।
- **Tenant पहचान subdomain से** — request के Host header से tenant resolve हो; wildcard DNS + wildcard TLS।
- **Data isolation** — हर तालिका/रिकॉर्ड में `tenant_id`; कोई tenant दूसरे का ग्राहक-डेटा न देख सके (query स्तर पर अनिवार्य filter + परीक्षण)।
- **Branding config** — ज्योतिषी का नाम, फोटो, संपर्क, रंग, लोगो — config से, code से नहीं।
- **रिपोर्ट पर ज्योतिषी का नाम** — PDF/रिपोर्ट में tenant branding; नीचे छोटा "Powered by Nasven" (केवल free tier में)।

## 2. संरचना (existing system में)

```
                    ┌─────────────────────────────┐
  naam.nasven.com ─▶│  Wildcard DNS + TLS         │
  dusra.nasven.com─▶│  (Cloudflare / hosting)     │
                    └──────────────┬──────────────┘
                                   ▼
                    ┌─────────────────────────────┐
                    │  Tenant Resolution          │
                    │  Host → tenant_id           │
                    │  (middleware, cache सहित)   │
                    └──────────────┬──────────────┘
                                   ▼
        ┌──────────────────────────────────────────────┐
        │  साझा अनुप्रयोग (एक ही deployment)            │
        │  • सार्वजनिक प्रोफ़ाइल पृष्ठ (branding सहित)  │
        │  • कुंडली गणना (ग्रहलाघव इंजन)              │
        │  • रिपोर्ट निर्माण (tenant branding)          │
        │  • ग्राहक रिकॉर्ड (tenant_id से अलग)         │
        │  • Plan / entitlement जाँच (server-side)      │
        └──────────────────────────────────────────────┘
```

### Tenant resolution
- Middleware हर request पर Host से subdomain निकाले और `tenants` तालिका से tenant खोजे।
- अज्ञात subdomain पर मुख्य साइट या 404 — कभी दूसरे tenant का डेटा नहीं।
- Tenant config cache हो (branding, plan), plan बदलने पर cache invalidate हो।

### Data model (न्यूनतम)
- `tenants`: id, subdomain (unique), नाम, branding config (JSON), plan, स्थिति, created_at
- मौजूदा ग्राहक/रिपोर्ट तालिकाओं में `tenant_id` (foreign key, index सहित)
- हर query में tenant filter अनिवार्य; ORM स्तर पर default scope ताकि भूल न हो।

### Branding
- प्रोफ़ाइल पृष्ठ: नाम, फोटो, परिचय, संपर्क, WhatsApp लिंक
- रिपोर्ट PDF: ज्योतिषी का नाम/लोगो शीर्ष पर; free tier में "Powered by Nasven"

## 3. योजना स्तर (plans / entitlements)

| स्तर | सुविधा |
|---|---|
| Free | केवल कुंडली देखना, Nasven branding सहित |
| Paid (मासिक) | subdomain, रिपोर्ट, ग्राहक रिकॉर्ड |
| Premium | अपना custom domain + अपने नाम की रिपोर्ट |

Entitlement जाँच server-side हो; plan बदलने पर तुरंत लागू।

## 4. MVP कार्य-सूची

- [ ] Tenant model + subdomain resolution (middleware)
- [ ] Wildcard DNS/TLS व्यवस्था (वर्तमान hosting के अनुसार)
- [ ] Tenant branding config + सार्वजनिक प्रोफ़ाइल पृष्ठ
- [ ] ग्राहक रिकॉर्ड में tenant isolation + isolation परीक्षण
- [ ] रिपोर्ट में tenant branding
- [ ] Plan/entitlement जाँच + मासिक भुगतान प्रवाह से जोड़ना
- [ ] Demo tenant (प्रदर्शन खाता) — 5 मिनट के demo के लिए

## 5. बाद में (MVP के बाद)

- Custom domain (CNAME + स्वतः TLS)
- ज्योतिषी के ग्राहकों से सीधा भुगतान और revenue share
- Tenant-wise analytics

## 6. स्वीकृति मानदंड

- नया ज्योतिषी 10 मिनट से कम में subdomain सहित चालू हो जाए, बिना code बदलाव के।
- दो tenant एक-दूसरे का डेटा किसी भी स्थिति में न देख सकें (परीक्षण से सिद्ध)।
- मौजूदा एकल-उपयोगकर्ता प्रवाह न टूटे।

## 7. संदर्भ

- संबंधित issue: #946 (पहला सशुल्क ग्राहक — केवल चार कार्य)
- ग्राहक: ज्योतिषी / पंडित / ज्योतिष का छोटा व्यवसाय
- नियम: यह कार्य तभी आगे बढ़े जब #946 का सशुल्क प्रवाह तैयार हो; feature freeze का सम्मान।
