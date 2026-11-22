# NASVEN — Cloudflare Workers पर डिप्लॉयमेंट का पूरा प्लान

**दिनांक:** 22-11-2026 · **स्वामी:** Director · **स्थिति:** PLANNED (PR-1 में नियम और यह प्लान; कोड अभी नहीं हिला)

---

## 1. एक पंक्ति में फ़ैसला

**एक बैकएंड Worker + हर फ्रंटएंड का अपना अलग Worker। कोड एक ही रहेगा। VPS पर जाना हो तो सिर्फ़ दो सेटिंग बदलेंगी — कोई फ़ाइल नहीं।**

---

## 2. टोपोलॉजी — कौन-कौन से Worker बनेंगे

### बैकएंड (एक ही)

| Worker | पता | क्या करता है |
|---|---|---|
| `nasven-core-api` | `api.nasven.com` | पूरा Hono API — सारे मॉड्यूल (auth, lms, crm, books, desk, astrology, portal, marketplace, ai-staff, hosting…) |

### फ्रंटएंड (हर ऐप अलग)

| Worker / Pages प्रोजेक्ट | पता |
|---|---|
| `nasven-admin` | `admin.nasven.com` |
| `nasven-lms` | `lms.nasven.com` |
| `nasven-crm` | `crm.nasven.com` |
| `nasven-books` | `books.nasven.com` |
| `nasven-astrology` | `astrology.nasven.com` |
| `nasven-marketplace` | `marketplace.nasven.com` |
| `nasven-portal` | `portal.nasven.com` |
| `nasven-desk` | `desk.nasven.com` |
| `nasven-yagya-ashram` | `www.yagyaashram.com` |
| `nasven-site` | `www.nasven.com` |
| `navasanganakah-site` | `www.navasanganakah.com` |

**अलग Worker क्यों:** हर ऐप अपनी रफ़्तार से deploy हो, एक ऐप का बग बाकी को न गिराए, और स्टैटिक फ़ाइलें Cloudflare पर मुफ़्त चलें (static assets पर कोई शुल्क नहीं)।

### साझा संसाधन

| संसाधन | क्या |
|---|---|
| Hyperdrive → Neon | एक PostgreSQL, सबके लिए |
| R2 (`nasven-media`) | सारी फ़ाइलें |
| Queues (`nasven-dispatch`) | बैकग्राउंड काम |
| VPS | LiveKit/coturn (मीडिया), Caddy होस्टिंग पैनल, `pg_dump` बैकअप |

---

## 3. क्या रहेगा, क्या नहीं रहेगा

### रहेगा (जैसा है वैसा)

- पूरा Hono ऐप और उसका ढाँचा
- सारे controllers, services, routes, middlewares
- **546 `db.query()` कॉल, 593 `$1` प्लेसहोल्डर, 52 migration** — एक अक्षर नहीं बदलेगा
- JSONB, plpgsql ट्रिगर, `gen_random_uuid()` — PostgreSQL वही है
- JWT, bcrypt, SHA-256 (`node:crypto`)
- `astronomy-engine`, `tweetsodium`
- दोनों entry फ़ाइलें — `worker.ts` और `server.ts`

### नहीं रहेगा (Workers पर ये संभव नहीं)

| चीज़ | क्यों | उसकी जगह |
|---|---|---|
| डिस्क पर फ़ाइल लिखना | `node:fs` Workers पर **आभासी** है — अगली रिक्वेस्ट तक नहीं बचता | R2 |
| `nodemailer` SMTP | `node:tls` आधा-अधूरा है | Zoho Mail HTTP API |
| `child_process` + `sudo` (Caddy पैनल) | Workers में प्रोसेस नहीं | VPS सर्विस, HTTP से |
| `pg_dump` बैकअप | शेल नहीं | Neon का restore + VPS बैकअप |
| `setInterval` डिस्पैचर | लंबा प्रोसेस नहीं टिकता | Queues + Cron Trigger |
| `migrator.ts` का फ़ाइल पढ़ना | `.sql` फ़ाइलें बंडल में नहीं | CI से migrations |

---

## 4. "डबल कोड नहीं होगा" — यह कैसे सच होगा

यह आपकी सबसे बड़ी चिंता थी। इसका जवाब संख्या में:

| | पंक्तियाँ |
|---|---|
| पूरा बैकएंड | 48,454 |
| दोहराया जाने वाला कोड (adapters) | **~500** |
| यानी दोहराव | **~1%** |

दोहराव सिर्फ़ पाँच adapter में है, और वह भी जान-बूझकर:

```
core/adapters/
├── db/          db.interface.ts | db.workers.ts | db.node.ts
├── storage/     storage.interface.ts | storage.workers.ts | storage.node.ts
├── mail/        mail.interface.ts | mail.workers.ts | mail.node.ts
├── scheduler/   scheduler.interface.ts | scheduler.workers.ts | scheduler.node.ts
└── secrets/     secrets.interface.ts | secrets.workers.ts | secrets.node.ts
```

तीन नियम जो दोहराव को फैलने से रोकते हैं:

1. **बिज़नेस कोड में एक भी `if (RUNTIME)` नहीं।** चुनाव सिर्फ़ `core/runtime/index.ts` में, एक बार।
2. **बैन किए API** (`node:fs`, `child_process`, `nodemailer`, `pg`, `setInterval`, `process.env`) सिर्फ़ adapters, दोनों entry और `env.ts` में।
3. **CI गेट:** `ci:check-runtime-purity` उल्लंघन को फ़ाइल+लाइन के साथ रोकेगा, और `build:node` + `build:worker` दोनों चलेंगे।

---

## 5. Workers के लिए कोड में क्या डिलीट / अपडेट होगा

| # | फ़ाइल | क्या हटेगा | क्या जुड़ेगा | पंक्तियाँ |
|---|---|---|---|---|
| 1 | `core/config/env.ts` | `loadEnvFiles()` का fs हिस्सा | bindings से पढ़ना | ~15 हटेंगी |
| 2 | `core/db/pool.ts` | `new Pool(...)` और pool इवेंट | `db` adapter कॉल | ~30 हटेंगी |
| 3 | `core/adapters/storage.adapter.ts` | पूरा fs हिस्सा | R2 `put/get/delete` | ~90 हटेंगी |
| 4 | `core/email/mailer.service.ts` | `nodemailer` import + transport | Zoho HTTP API | ~40 हटेंगी |
| 5 | `core/events/event.dispatcher.ts` | `setInterval` वाला `start()` | `tick()` बाहर से बुलाना | ~12 हटेंगी |
| 6 | `core/db/migrator.ts` | `.sql` फ़ाइलें पढ़ना | CI-आधारित migration | ~30 हटेंगी |
| 7 | `modules/hosting/hosting.caddy.service.ts` + `hosting.certificates.controller.ts` | `child_process`, `sudo`, cert लिखना | VPS सर्विस के HTTP कॉल | ~60 हटेंगी |
| 8 | `modules/system/backup.service.ts` | `spawn('bash')` | Neon restore / VPS कॉल | ~40 हटेंगी |
| 9 | `next.config.ts` | `serverExternalPackages: ['pg','bcryptjs']` | — | 1 पंक्ति |
| 10 | नई | — | 10 adapter फ़ाइलें + `core/runtime/index.ts` | ~500 जुड़ेंगी |

**कुल:** लगभग **300 पंक्तियाँ हटेंगी, 500 जुड़ेंगी** — यानी शुद्ध +200, 48 हज़ार की तुलना में।

**जो नहीं हटेगा:** `server.ts`, सारे controllers/services/routes, सारी SQL, सारे migrations।

---

## 6. VPS पर जाना हो तो क्या करना पड़ेगा (कोड शून्य)

| कदम | क्या |
|---|---|
| 1 | `RUNTIME=node-vps` सेट करें |
| 2 | `.env` में `PGHOST`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` |
| 3 | (पहली बार) `sudo bash infrastructure/scripts/setup-vps.sh` |
| 4 | `npm run ci:run-migrations` |
| 5 | `bash infrastructure/scripts/auto-deploy.sh` (PM2 + Caddy) |
| 6 | DNS: `api.nasven.com` → VPS का IP |

**समय: 30–60 मिनट। कोड में बदलाव: शून्य। कोई PR नहीं, कोई commit नहीं।**

वापस Workers पर आना भी वही: `RUNTIME=workers`, Hyperdrive binding, `wrangler deploy`, DNS वापस। **5–15 मिनट।**

---

## 7. CI/CD और पोर्ट की बात

1. **Workers पर पोर्ट नहीं होते** — हर Worker का अपना hostname होता है। इसलिए पोर्ट टोपोलॉजी (rule 03) सिर्फ़ **VPS रनटाइम** पर लागू है।
2. **दो deploy pipelines, दोनों `main` से:**
   - `deploy-vps.yml` — आज जैसा है वैसा (fallback के लिए ज़िंदा रहेगा)
   - `deploy-workers.yml` — नया: `wrangler deploy` बैकएंड के लिए + हर फ्रंटएंड ऐप के लिए
3. **किसी भी pipeline में `|| true` नहीं**, और deploy के बाद `/health` 200/UP अनिवार्य।
4. **Migrations Worker नहीं चलाएगा** — CI से Neon पर चलेंगी, deploy से पहले, additive ही।

---

## 8. समय का ईमानदार हिसाब

| काम | समय |
|---|---|
| PR-1 (नियम + प्लान) | **हो गया** |
| Neon प्रोजेक्ट + Hyperdrive binding | 1 घंटा |
| PR-2: पाँच adapter + `RUNTIME` + purity गेट + दोहरा बिल्ड | 2–3 दिन |
| PR-3: Queues, मेल, VPS-सर्विस अलग करना, migrator | 2–3 दिन |
| पहला end-to-end टेस्ट (`desk` मॉड्यूल, 430 पंक्ति) | 1 दिन |
| 11 फ्रंटएंड Workers (हर ऐप 2–3 घंटे) | 2–3 दिन |
| **कुल** | **~2 हफ़्ते** (एक-एक करके करें तो 1 हफ़्ता भी) |

---

## 9. जोखिम — जो पहले से नापे हुए हैं

| जोखिम | आँकड़ा | इलाज |
|---|---|---|
| bcrypt CPU | **455 ms प्रति लॉगिन** (`SALT_ROUNDS=12`) | 3 करोड़ CPU-ms में ~66,000 लॉगिन; 20,000/माह पर cost 11 या PBKDF2 पर विचार |
| फ्री टियर | 10 ms CPU | **Paid अनिवार्य** — फ्री पर लॉगिन चलेगा ही नहीं |
| Neon का ठंडा जागना | 5 मिनट बाद compute शून्य, पहली क्वेरी में कुछ सौ ms | पहले ग्राहक तक चलेगा; बाद में scale-to-zero बंद |
| SMTP | nodemailer नहीं चलेगा | Zoho Mail HTTP API (पहले से Zoho One है) |
| Caddy पैनल | Workers पर नहीं | VPS पर सर्विस बनी रहेगी, API उसे HTTP से बुलाएगा |

---

## 10. बिल न बढ़े — नियम

1. Workers Paid ही एकमात्र सब्सक्रिप्शन; Enterprise नहीं।
2. **Spending limit + अलर्ट $5/$10/$20 — पहले deploy से पहले।**
3. Neon Free पहले चुकते ग्राहक तक; फिर Launch + scale-to-zero ON (~₹175/माह)।
4. फ़ाइलें R2 में, डेटाबेस में कभी नहीं (Neon Free = 1 GB)।
5. लॉग 90 दिन पर कटाई — वरना ऑडिट टेबल ग्राहकों से पहले भर जाएँगी।
6. कोई नई Cloudflare सर्विस बिना लिखित लागत-नोट के नहीं।

---

## 11. अगला कदम

1. **PR #1 merge** — नियम 00/03/05/18, AI_INSTRUCTIONS, प्लान।
2. **Neon प्रोजेक्ट** बनाइए (भारत/सिंगापुर) → connection string।
3. **PR-2** — असली cutover: adapters, `RUNTIME` स्विच, purity गेट, दोहरा बिल्ड।
