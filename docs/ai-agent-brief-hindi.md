# NASVEN — AI Agent को देने वाला अपडेट ब्रीफ़

**दिनांक:** 22-11-2026 · **किसके लिए:** कोई भी AI agent (NASVEN Build Partner, Claude, Cursor, Copilot)
**कैसे इस्तेमाल करें:** §9 का प्रॉम्प्ट कॉपी करके agent को दें, और साथ में यह पूरी फ़ाइल संदर्भ के लिए।

---

## 0. यह दस्तावेज़ क्या है

यह बताता है कि agent को **क्या करना है, क्या नहीं करना है, और किस क्रम में** — ताकि वह इस प्लान के हिसाब से कोड लिखे और हमें बाद में माइग्रेशन में तकलीफ़ न हो।

अगर agent इस दस्तावेज़ और अपनी आदतों में टकराव देखे, तो **यह दस्तावेज़ जीतेगा।**

---

## 1. संदर्भ — agent को यह समझना है

- **कंपनी:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED · ब्रांड: NASVEN
- **काम वाला रेपो:** `NavaSanganakah-Multiventures/nasven-system-temp-cloudflare`
- **मुख्य रेपो (संदर्भ के लिए):** `NavaSanganakah-Multiventures/nasven-system`
- **प्राथमिक रनटाइम:** अपना VPS (Node 20 + PM2 + Caddy), `server.ts` (`RUNTIME=node-vps`)
- **अंतरिम होस्ट:** Google Cloud Run — वही `server.ts`, बस env + DNS अलग (`PLATFORM=cloud-run`)
- **रिटायर:** बैकएंड Cloudflare Worker (`worker.ts`) — सिर्फ़ manual legacy, production target नहीं
- **डेटाबेस:** PostgreSQL (VPS पर local या managed; Cloud Run पर managed) — हर जगह वही SQL
- **स्टोरेज:** लोकल डिस्क वॉल्ट (VPS) / GCS FUSE mount (Cloud Run) / R2 सिर्फ़ अगर Worker फिर चालू हो
- **बैकएंड का आकार:** 48,454 पंक्ति, 368 फ़ाइलें, 546 `db.query()`, 52 migration

---

## 2. जो कभी नहीं करना (सख़्त मना)

| मना | क्यों |
|---|---|
| `main` पर सीधे commit | Rule 01 — हर काम ब्रांच + PR से |
| PR **merge** करना | Rule 14 §9.2 — merge सिर्फ़ Director करेगा |
| D1 / SQLite अपनाना | 52 migration + 593 `$1` + JSONB + plpgsql — पूरा rewrite |
| `workerd` अपने VPS पर | वह रनटाइम है, प्लेटफ़ॉर्म नहीं |
| AppSail / Lambda / Firebase / Vercel जोड़ना | एक ही प्राइमरी रनटाइम रहेगा |
| बिज़नेस कोड में `if (RUNTIME)` | चुनाव सिर्फ़ `core/runtime/index.ts` में |
| `node:fs`, `child_process`, `nodemailer`, `pg`, `setInterval`, `process.env` — adapters के बाहर | Rule 18 §3 — CI इसे fail करेगा |
| `|| true`, `git reset --hard` | Rule 05 — छिपाना और मिटाना दोनों मना |
| एक PR में 8 फ़ाइल / 400 पंक्ति / 250 पंक्ति प्रति फ़ाइल से ज़्यादा | Rule 12 + 14 |
| लिखित हाँ के बिना ब्रांच खोलना | पहले प्रस्ताव, फिर काम |
| "हो गया" कहना बिना status label | IMPLEMENTED / PARTIAL / PLANNED में से एक |

---

## 3. जो हमेशा करना

1. **पढ़ने का क्रम:** `rules/00-SAMVIDHAN.md` → `rules/18-runtime-portability.md` → `rules/03` / `05` → जिस मॉड्यूल का काम है।
2. **काम का क्रम:** प्रस्ताव (ब्रांच नाम, बदलती फ़ाइलें, गेट, जोखिम, rollback) → Director की लिखित हाँ → ब्रांच → PR → **merge नहीं**।
3. **हर PR पर गेट:** `npx tsc --noEmit`, `npm run lint`, `ci:check-limits`, `ci:verify-db`, `build:node`, `build:worker`।
4. **जवाब हिंदी में, कोड और नाम अंग्रेज़ी में।**
5. **जो नापा नहीं, वह लिखा नहीं** — आँकड़े चलाकर दें, अनुमान से नहीं।

---

## 4. आर्किटेक्चर का सबसे ज़रूरी नियम

> **सिर्फ़ VPS। Cloud Run उसी code का अंतरिम ठिकाना है। Workers रिटायर।**

1. हर नई सुविधा `RUNTIME=node-vps` पर बनेगी और चलेगी — VPS और Cloud Run दोनों पर वही code।
2. Adapter का इंटरफ़ेस VPS की क्षमता से तय होगा; किसी और host को उस तक **ऊपर उठना** पड़ेगा, नीचे नहीं खींचना।
3. दोहराव सिर्फ़ adapter में — बिज़नेस कोड में एक पंक्ति भी host-specific नहीं।
4. **Host बदलने में बदलेंगी सिर्फ़ तीन चीज़ें:** `PLATFORM`, connection config, DNS। कोई फ़ाइल edit नहीं, कोई PR नहीं, कोई commit नहीं।

``` 
core/adapters/
├── db/          db.interface.ts | db.workers.ts | db.node.ts
├── storage/     storage.interface.ts | storage.workers.ts | storage.node.ts
├── mail/        mail.interface.ts | mail.workers.ts | mail.node.ts
├── scheduler/   scheduler.interface.ts | scheduler.workers.ts | scheduler.node.ts
└── secrets/     secrets.interface.ts | secrets.workers.ts | secrets.node.ts
```

---

## 5. काम की सूची — agent को यही करना है, इसी क्रम में

### PR-2 — `feat/cf-adapters-db-storage` (2–3 दिन)

| फ़ाइल | क्या |
|---|---|
| `core/adapters/*/` (नई) | पाँच adapter, दोनों कार्यान्वयन |
| `core/runtime/index.ts` (नई) | `RUNTIME` पढ़कर adapter चुनना — **एकमात्र चुनाव-बिंदु** |
| `core/config/env.ts` | fs वाला `.env` पढ़ना हटाना; bindings से |
| `core/db/pool.ts` | `new Pool(...)` हटाकर `db` adapter |
| `core/adapters/storage.adapter.ts` | fs हटाकर R2 / डिस्क |
| `backend/scripts/ci/check-runtime-purity.ts` (नई) | बैन किए API का गेट |
| `package.json` | `build:node`, `build:worker`, `ci:check-runtime-purity` |

### PR-3 — `feat/cf-queues-mail-vps-services` (2–3 दिन)

| फ़ाइल | क्या |
|---|---|
| `core/email/mailer.service.ts` | nodemailer हटाकर Zoho Mail HTTP API |
| `core/events/event.dispatcher.ts` | `setInterval` हटाकर Queues/Cron से `tick()` |
| `core/db/migrator.ts` | `.sql` फ़ाइल पढ़ना हटाकर CI-आधारित migration |
| `modules/hosting/*` | Caddy पैनल `vps-service` adapter के पीछे |
| `modules/system/backup.service.ts` | `spawn('bash')` `vps-service` के पीछे |
| `next.config.ts` | `serverExternalPackages` हटाना |
| `.github/workflows/deploy-worker.yml` | **रिटायर** — manual-only legacy, `main` से auto-deploy नहीं |

### PR-4 से आगे — फ्रंटएंड Workers (2–3 दिन)

हर ऐप का अलग Worker: `admin`, `account`, `astrology`, `yagya-ashram`, `nasven-site`, `navasanganakah-site`।

---

## 6. "हो गया" का मतलब (Definition of Done)

किसी भी काम को पूरा तभी कहेंगे जब:

1. `RUNTIME=node-vps` पर पूरा सिस्टम पहले जैसा चलता है — कोई सुविधा घटी नहीं।
2. `RUNTIME=workers` पर `/health` 200/UP और एक मॉड्यूल का असली काम चलता है।
3. दोनों बिल्ड हरे; purity गेट हरा।
4. PR में लिखा हो: क्या बदला, क्या जाँचा, rollback क्या है।
5. Status label लगा हो — IMPLEMENTED / PARTIAL / PLANNED।

---

## 7. कोड की शैली

- एक फ़ाइल **250 पंक्ति से कम** (Rule 12); हर adapter छोटा और एक काम का।
- इंटरफ़ेस में सिर्फ़ वही जो दोनों रनटाइम दे सकते हैं — किसी एक की ख़ास चीज़ इंटरफ़ेस में नहीं।
- `process.env` सिर्फ़ `core/config/env.ts` में; बाकी हर जगह `env.X`.
- नई सुविधा = पहले VPS कार्यान्वयन, फिर Workers कार्यान्वयन, फिर दोनों का टेस्ट।
- टिप्पणी हिंदी या अंग्रेज़ी — पर **क्यों** लिखें, **क्या** नहीं (कोड खुद बताता है)।

---

## 8. जो AI अक्सर गलत करता है — यहाँ रोकना है

| आम गलती | रोकने का तरीका |
|---|---|
| पूरा माइग्रेशन एक PR में ठोक देना | 8 फ़ाइल / 400 पंक्ति की सीमा याद दिलाएँ |
| Workers-only API (KV, D1, DO) सीधे बिज़नेस कोड में डालना | adapter के पीछे ही, वरना VPS पर कोड मरा रहेगा |
| "अभी के लिए" fs/child_process इस्तेमाल करना | purity गेट तुरंत fail करेगा |
| बिना नापे "तेज़/सस्ता" कहना | आँकड़ा माँगें — जैसे bcrypt 455 ms, 546 क्वेरी |
| यह सोचना कि `node:fs` असली डिस्क है | Workers पर वह आभासी (virtual) है, अगली रिक्वेस्ट तक नहीं बचता |
| `nodejs_compat_v2` flag जोड़ना | तारीख़ `2026-08-04` या बाद हो तो flag की ज़रूरत नहीं, Wrangler अनदेखा करता है |
| VPS को "बाद में देखेंगे" कहकर छोड़ देना | हर महीने VPS drill — वरना fallback काग़ज़ी हो जाएगा |

---

## 9. पेस्ट करने लायक प्रॉम्प्ट (agent को यह दें)

```
You are working on NASVEN's repository:
NavaSanganakah-Multiventures/nasven-system-temp-cloudflare

Runtime contract (non-negotiable):
- Production runtime: own VPS (Node 20 + PM2 + Caddy) via server.ts, RUNTIME=node-vps.
- Interim host: Google Cloud Run runs the SAME server.ts with PLATFORM=cloud-run.
  Moving to the VPS later is env + DNS only, never a code rewrite.
- The backend Cloudflare Worker (worker.ts) is RETIRED. It must stay buildable
  (build:worker) but must never be deployed or claim api.nasven.com.
- Database: PostgreSQL everywhere. Never SQLite, never D1.
- Storage: local vault on VPS; GCS FUSE mount on Cloud Run; R2 only if the
  Worker is ever revived.

Design law:
- Build every feature on the node-vps runtime. There is no second production runtime.
- Adapter interfaces are shaped by what the VPS can do, not by a host's extras.
- All runtime-specific code lives only in core/adapters/. Selection happens once,
  in core/runtime/index.ts, from RUNTIME=workers|node-vps and PLATFORM=vps|cloud-run.
- Never write `if (RUNTIME)` in business code.

Forbidden outside core/adapters/, the two entry files and core/config/env.ts:
node:fs, node:child_process, nodemailer, pg, setInterval, process.env.

Migration test (must stay true):
- Moving to the VPS may change only RUNTIME, the connection config and DNS.
- No file edit, no PR, no commit. If one line of code must change, stop and ask.

Process:
- Read rules/00-SAMVIDHAN.md and rules/18-runtime-portability.md first.
- Propose first: branch name, files, gates, risks, rollback. Wait for written yes.
- Never work on main, never merge a PR.
- Max 8 files and 400 diff lines per PR; max 250 lines per TypeScript file.
- Every PR must pass: tsc --noEmit, lint, ci:check-limits, ci:verify-db,
  build:node AND build:worker.

Report honestly: label every claim IMPLEMENTED, PARTIAL or PLANNED.
Do not guess numbers — measure them and show the measurement.
```

---

## 10. अगला कदम

यह ब्रीफ़ agent को दे दीजिए, और साथ में PR #3 (नियम) व #4 (प्लान) merge करा दीजिए। उसके बाद agent को सिर्फ़ इतना कहना होगा: **"PR-2 शुरू करो"** — बाकी सब इसमें लिखा है।
