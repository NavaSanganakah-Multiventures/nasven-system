# Rule 14 — Autonomous Agents / AI Staff (स्वायत्त एजेंट अनुशासन)

> **Status: DEPRECATED (Runtime `ai-staff`)** — The `ai-staff` module and legacy enterprise agent tables (`org_ai_settings`, `agent_policies`, `policy_*`, `agent_actions`, `action_outcomes`, `approval_requests`, `ai_chat_*`) are scheduled for phased removal across **Phases D1–D4** (`Rule 20 §4.2`). Permanent coding-agent limits and status-label rules (`§9`, `§11`) reside in `rules/08-ai-governance.md` (`§2.3–2.4`) and `rules/06-code-quality.md`.

> **मूल नियम:** Agent कभी अपनी मर्ज़ी से नहीं चलता। वह उसी सीमा तक चलता है जो
> organization ने दी है, उसी शब्दावली का उपयोग करता है जो catalogue में है, और
> जो पैसा या statutory record छूता है वह हमेशा मनुष्य के हाथ में रहता है।

## 1. शब्दावली (Vocabulary)

| Term | Meaning |
| ---- | ------- |
| **Agent** | एक ही global agent (`NASVEN AI`) — सभी modules के tools उसके पास हैं, tools module-namespaced हैं (`lms.*`, `books.*`, `crm.*`) |
| **Policy** | Organization का एक नियम: trigger + condition + action + autonomy + limits, JSONB में versioned |
| **Tool** | एक service call जो agent चला सकता है — कभी raw SQL नहीं |
| **Trigger** | `schedule` (cron), `event` (EVENT_CATALOG का नाम), `threshold` (field scan) |
| **Action** | Tool का एक execution, `agent_actions` में दर्ज |
| **Autonomy** | वह अधिकतम स्तर जिस तक agent अकेले जा सकता है |

## 2. Autonomy Ceiling (छत का नियम)

1. चार ही स्तर हैं — इसके अलावा कुछ नहीं: `SUGGEST`, `APPROVE`, `AUTO`, `FULL`.
   Default हमेशा `APPROVE`.
2. **छत organization तय करती है, policy नहीं।** कोई policy अपनी छत से ऊपर नहीं
   जा सकती — validation इसे रोकता है, runtime पर भरोसा नहीं।
3. छत बदलने का अधिकार सिर्फ `OWNER` के पास है (`PUT /api/v1/ai-staff/settings`)।
   ADMIN बाकी settings (quiet hours, caps, kill switch) बदल सकता है, पर `autonomyCeiling`
   पर API `403 OWNER_ONLY` लौटाता है।
4. कुछ tools की अपनी छत छत से भी नीचे तय है (parent call = `APPROVE`) — यह code
   में hardcoded है, setting से override नहीं होती।
5. नया autonomy स्तर जोड़ना constitution संशोधन है — बिना rules PR के नहीं।

## 3. Tool Catalogue Law (शब्दावली का ताला)

1. Agent केवल उन्हीं tools को चला सकता है जो `modules/ai-staff/policy.catalog.ts`
   में listed हैं। Catalogue से बाहर का कोई tool नाम = policy reject.
2. हर tool में अनिवार्य: `name`, `kind` (`read` | `write`), `description`,
   `maxAutonomy`, और `supportsDryRun`.
3. Tool का handler **service layer** को call करता है — कभी सीधा SQL नहीं। इससे
   RBAC, quota और audit अपने आप लागू रहते हैं (Rule 09).
4. `org_id` केवल request context से आता है। Model के output में `org_id` कभी
   स्वीकार नहीं किया जाता — यही cross-org leak का असली बचाव है।
5. नया event जोड़ना है तो `EVENT_CATALOG` में और उसके producer में — दोनों जगह
   एक ही PR में। बिना producer का event = मृत नियम।

## 4. Policy Lifecycle (नियम बनने की प्रक्रिया)

1. क्रम अनिवार्य है: **NL text → compile → validate → dry-run → मनुष्य की पुष्टि →
   version → ACTIVATE**.
2. `dry-run` के बिना कोई policy `ACTIVE` नहीं होती — owner को संख्या, रकम और
   नमूने दिखाना ज़रूरी है.
3. हर save पर `policy_versions` में नई row — पुरानी version immutable.
4. Compile दो रास्तों से: deterministic parser पहले (मुफ़्त, तुरंत), फिर AI
   adapter. दोनों का output एक ही validator से गुज़रता है.
5. Model "समझ नहीं पाया" कहे तो साफ़ error + उदाहरण दें — अंदाज़ा कभी नहीं.

## 5. Approval Classes (कौन-सा काम किसके हाथ में)

| वर्ग | उदाहरण | नियम |
| ---- | ------ | ---- |
| **Read** | absentees list, overdue invoices | बिना approval, लेकिन हर call ledger में |
| **Write (संदेश)** | absence alert, fee reminder | approval या policy के level के अनुसार |
| **Write (बड़ी रकम)** | ₹25,000 से ऊपर reminder | हमेशा मनुष्य का decision |
| **Voice** | parent को call | कभी auto नहीं — केवल proposal |
| **Statutory** | TC / certificate | हमेशा approval |
| **पैसा** | refund, payment mark, plan change | **agent के लिए बिलकुल बंद** — केवल admin portal |

## 6. Blast Radius (विस्फोट की सीमा)

1. हर org के तीन cap: `max_actions_per_day`, `max_calls_per_day`,
   `monthly_cost_cap_paise`. Cap टूटे तो agent रुके और owner को बताए — चुपचाप
   आगे न बढ़े.
2. `quiet_hours` (default 21:00–09:00) सभी outreach पर लागू.
3. नई policy का पहला run sample-first हो (10% या पहले 20) — पूरा batch नहीं.
4. `kill_switch` हमेशा उपलब्ध और एक ही click में सब policies रोक देता है.
   Kill switch ON हो तो ACTIVATE को HTTP 409 मिले, चुपचाप कुछ न हो.

## 7. Voice (फ़ोन पर AI)

1. Call से पहले **consent** (recording + outreach) और **DLT/TRAI** अनुपालन
   ज़रूरी — consent के बिना कोई outbound call नहीं.
2. Call कभी autonomous नहीं — केवल proposal, जिसे मनुष्य approve करे.
3. Confirm हमेशा दोहरा कर: जो TTS बोल रहा है वही text approval में दिखे.
4. Recording/transcript पर retention (90 दिन) और PII masking लागू.

## 8. Outcome Loop (नतीजा, न कि सिर्फ़ संदेश)

1. हर action का नतीजा `action_outcomes` में दर्ज हो (payment.received,
   attendance.resumed, reply.received) — attribution window tool के हिसाब से.
2. Agent अपनी policy **खुद नहीं बदलता**. वह सुझाव देता है, बदलना मनुष्य का
   click है — auto-tuning forbidden.

## 9. Coding Agents (जो code लिखते हैं)

1. Rule 01 पूरी तरह लागू: नई branch → PR. `main` पर कभी नहीं.
2. Merge कभी नहीं — review और merge मनुष्य का.
3. एक PR में अधिकतम 400 lines diff और अधिकतम 8 files; बड़ा काम = कई PR.
4. Gate bypass forbidden: `tsc`, lint, `ci:check-limits`, `verify-db`, module tests
   पास हुए बिना PR नहीं.
5. Spec पहले, code बाद — requirement और plan मनुष्य की मंज़ूरी के बाद.
6. Agent कभी अपने आप merge नहीं करता (§9.2). यदि Director किसी **एक** PR के लिए
   merge का लिखित निर्देश दे, तो वह निर्देश उसी PR पर दर्ज होगा, और merge
   Rule 01 §2.1 की छहों शर्तें पूरी होने पर ही होगा — CI अनदेखा या लाल हो तो
   कभी नहीं, चाहे निर्देश कितना साफ़ हो.

## 10. निषेध (जो कभी नहीं)

1. Agent से पैसा हिलाना, refund, plan change, payment mark.
2. Production DB पर agent का direct SQL.
3. Catalogue से बाहर tool/event चलाना या नया tool runtime पर बनाना.
4. `org_id` model output से लेना.
5. Customer data पर model training बिना लिखित consent.
6. Approval के बिना बड़ा blast radius (पूरा batch, पूरा school).
7. Rules बदलना बिना अलग rules PR.

## 11. Status Labels (सच बोलने का नियम)

हर दस्तावेज़ और PR में स्पष्ट लिखें: **IMPLEMENTED** (code + test मौजूद),
**PARTIAL** (कुछ हिस्सा), **PLANNED** (केवल design). बिना label किसी चीज़ को
"हो गया" न लिखें — partitioning वाली गलती दोबारा नहीं.

## 12. वर्तमान स्थिति (IMPLEMENTED, migration 0036)

`org_ai_settings`, `agent_policies`, `policy_versions`, `policy_runs`,
`agent_actions`, `action_outcomes`, `event_outbox`; `/api/v1/ai-staff/*`;
deterministic + AI compiler; dry-run (fees, absence, call); kill switch;
outbox dispatcher; `attendance.marked` producer. **PLANNED:** approvals inbox,
actual WhatsApp/SMS sending, voice, dashboard, dev agent.
