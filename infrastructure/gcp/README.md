# Core API → Google Cloud Run (project `nasven`)

**स्थिति:** **Tested** (2027-01-02 को सुधारा गया): Cloud Run service `nasven-core-api` deploy और smoke test में सफल है। **Production traffic अभी VPS पर है**; `api.nasven.com` का Cloud Run पर cutover संस्थापक ने अनुमोदित नहीं किया है। पहले यहाँ "LIVE" लिखा था; "Live" का अर्थ production traffic का प्रमाण है ([Service Map](../SERVICE-MAP.md))।

| चीज़ | विवरण |
| --- | --- |
| Service URL | `https://nasven-core.cloud.run` (base domain, permanent) |
| run.app URL | `https://nasven-core-api-unvc3vpdja-el.a.run.app` |
| Latest revision | `nasven-core-api-00002-fcs` |
| `/health` | `{"status":"UP","platform":"cloud-run","database":"healthy"}` |
| `api.nasven.com` | अभी VPS पर है — Cloudflare Worker बनने पर Cloud Run पर shift होगा |

**अभी बाकी (अगले steps):**
- `api.nasven.com` → Cloudflare Worker → Cloud Run (Host header fix के लिए)
- ~~Cloud Scheduler → outbox tick (min=0 scale-to-zero के लिए)~~ **Superseded:** दो OIDC jobs (outbox tick, job reconcile) का registry, `bootstrap.sh` section 8 और runbook तैयार है (deploy नहीं हुआ), देखें `scheduler-runbook.md`।
- Staging environment secrets भरना

Director का निर्णय (1 जनवरी 2027):
- अब VPS पर deploy नहीं होगा।
- Core API Cloud Run पर चलेगा।
- Secrets और variables Google Secret Manager में रहेंगे।
- GitHub को ज़रूरत हो तो sync workflow वहाँ से भर देगा।

| फ़ाइल | काम |
| --- | --- |
| `core-api-runtime.json` | हर env नाम की सूची: secret है या variable, और staging/production की सेवा-सेटिंग |
| `core_api_runtime.py` | deploy config बनाना, GitHub→Secret Manager seed और Secret Manager→GitHub sync |
| `bootstrap.sh` | Cloud Shell setup, हर बार एक component और एक env: `--component core\|worker\|scheduler --env staging\|production`, default `plan` (APIs, Artifact Registry, service accounts, WIF, IAM, खाली secrets) |
| `wif_policy.py` | WIF provider की condition/mapping और हर SA का एक `deploy_scope` (workflow + environment); bootstrap और offline test दोनों यही पढ़ते हैं |
| `iam-before-after.md` | IAM/WIF की वर्तमान (audit) और लक्ष्य स्थिति, क्रमवार बदलाव, rollback, read-only सत्यापन (founder approval के लिए) |
| `.github/workflows/deploy-core-cloud-run.yml` | image build → digest से deploy (मौजूदा service पर `--no-traffic --tag candidate`) → candidate URL पर smoke (`/live`, `/health`, OIDC issuer) → `promote` से traffic (10 या 100) → विफल होने पर पिछली revision पर वापसी |
| `cloud_run_traffic.py`, `core_smoke.py` | workflow के सहायक: serving revision/tag URL पढ़ना (read-only) और smoke test; offline test `backend/tests/test-gcp-cloud-run-traffic.py` |
| `heavy-worker-runbook.md` | Heavy worker (private Cloud Run + Cloud Tasks): deploy, rollback, kill switch, benchmark |
| `.github/workflows/deploy-heavy-worker-cloud-run.yml` | worker image build → digest deploy → identity smoke test (बिना identity वाला request reject) → auto rollback |
| `.github/workflows/gcp-secrets.yml` | `seed-production`, `sync-github-dry-run`, `sync-github-apply` |

कोई service-account key download नहीं होती। GitHub Actions Workload Identity Federation (WIF) से कुछ मिनट का token लेता है। यह भरोसा केवल इसी repo (id `1438677555`), `main` branch और नामित GitHub environments पर है। GitHub jobs में gcloud, auth step के impersonated access token को token file (`auth/access_token_file`) से पढ़ता है — gcloud को दोबारा impersonate/refresh नहीं करना पड़ता, जिससे `iam.serviceAccounts.getAccessToken` denied नहीं आता। Provider condition: immutable `repository_id` और `repository_owner_id`, `ref == refs/heads/main`, `event_name == workflow_dispatch`, exact `workflow_ref`, `environment` claim। हर service account केवल एक `attribute.deploy_scope` (`<workflow file>:<environment>`, जैसे `deploy-core-cloud-run.yml:production`) से बँधा है, environment-only subject से नहीं। इसलिए उसी environment में चलने वाला दूसरा workflow (जैसे worker deploy) Core deployer नहीं बन सकता, और उल्टा भी। शेष जोखिम: `gcp-secrets.yml` के seed और sync jobs एक ही scope साझा करते हैं (workflow को दो environments में बाँटना बाकी है, `iam-before-after.md`)।

## Secret का नाम

`nasven-system-<env>-<env नाम lower-kebab में>`

उदाहरण: `JWT_ACCESS_SECRET` का production secret `nasven-system-production-jwt-access-secret` है।

गैर-secret settings (URLs, bucket नाम, SMTP host आदि) एक JSON secret में रहती हैं: `nasven-system-<env>-core-api-vars`।

Deploy हर secret का उस समय का नवीनतम संख्या वाला version pin करता है। Secret बदलने के बाद उसे लागू करने के लिए deploy दोबारा चलाएँ।

## आपको क्या करना है (क्रम से)

### 1. Google Cloud Shell में setup

1. https://console.cloud.google.com पर project `nasven` चुनें और billing चालू रखें।
2. **Billing → Budgets** में मासिक budget और 50/90/100% alert लगाएँ।
3. ऊपर दाएँ `>_` से **Cloud Shell** खोलें और ये commands चलाएँ:

```bash
git clone https://github.com/NavaSanganakah-Multiventures/nasven-system.git
cd nasven-system
bash infrastructure/gcp/bootstrap.sh --component core --env production          # केवल योजना दिखाता है
bash infrastructure/gcp/bootstrap.sh --component core --env production apply    # वास्तव में बनाता है
bash infrastructure/gcp/bootstrap.sh --component core --env staging apply
```

Repo private है, इसलिए clone के लिए GitHub username और एक token माँगा जाएगा। आख़िर में script दो मान छापेगा: `GCP_PROJECT_ID` और `GCP_WIF_PROVIDER`।

पुराना रूप `bootstrap.sh [plan|apply]` अब usage दिखाकर बिना कोई gcloud call किए रुक जाता है। Script कोई Cloud Run service नहीं बनाता और deployers को project-wide `run.admin`/`run.invoker` नहीं देता: deployer को केवल अपनी मौजूदा service पर `roles/run.admin` मिलता है। नई service (जैसे `nasven-core-api-staging`) founder एक बार बनाता है (`heavy-worker-runbook.md`, "Create the service once"), फिर `apply` दोबारा चलाएँ। Live IAM बदलाव का क्रम और rollback: `iam-before-after.md`।

अगर organization policy `allUsers` को Cloud Run invoker बनने से रोकती है, तो production सार्वजनिक नहीं हो पाएगा। ऐसे में **IAM → Organization policies → Domain restricted sharing** में इस project के लिए छूट देनी होगी।

### 2. GitHub में settings (Settings → Secrets and variables → Actions)

- **Variables** में step 1 वाले दोनों मान डालें:
  - `GCP_PROJECT_ID` = `nasven`
  - `GCP_WIF_PROVIDER` = `projects/<number>/locations/global/workloadIdentityPools/github-pool/providers/nasven-system`
- **Settings → Environments** में तीन environments बनाएँ: `staging`, `production`, `secrets-admin`।
  - तीनों में "Deployment branches" को केवल `main` पर सीमित करें।
  - `production` और `secrets-admin` में Required reviewer के रूप में खुद को जोड़ें।

### 3. मौजूदा GitHub secrets को Secret Manager में लाना

Actions → **GCP Secret Manager (seed and GitHub sync)** → Run workflow → `seed-production`।

यह GitHub के secrets और variables को production secrets में copy करता है। Log में सिर्फ़ नाम आते हैं:
- `added`: जो copy हुए।
- `kept`: जो पहले से मौजूद थे।
- `absent`: जो GitHub में नहीं थे।
- `rejected`: जो नियम पर खरे नहीं उतरे।

Seed अपने-आप दो सुधार करता है:
- `NEON_DATABASE_URL` को `sslmode=verify-full` के साथ `DATABASE_URL` बना देता है।
- wildcard वाला `ADMIN_ALLOWED_IPS` (जैसे `103.21.*`) नहीं लेता। Cloud Run पर इसमें सिर्फ़ शुद्ध IP/CIDR चलते हैं।

### 4. जो secrets GitHub में नहीं हैं, उन्हें Cloud Shell से डालें

Value को command में नहीं लिखना है, prompt पर paste करना है:

```bash
add() { read -rsp "$1 value: " v; echo; printf '%s' "$v" | gcloud secrets versions add "$1" --data-file=-; unset v; }
add nasven-system-production-admin-allowed-ips     # उदा. 203.0.113.4/32,198.51.100.0/24
add nasven-system-production-r2-access-key-id      # core-api media bucket का R2 token
add nasven-system-production-r2-secret-access-key
```

Core API के लिए Cloudflare R2 में **दो buckets** और एक API token बनाएँ। Cloud Run की disk स्थायी नहीं है, इसलिए storage का R2 पर होना अनिवार्य है।

| Bucket | variable | सेटिंग |
| --- | --- | --- |
| private (उदा. `nasven-private`) | `R2_BUCKET` | public access **बंद**: r2.dev subdomain disabled, कोई custom domain नहीं। `private/` keys यहीं। पढ़ना केवल 5 मिनट तक के presigned URL से |
| public (उदा. `nasven-public`) | `R2_PUBLIC_BUCKET` | केवल custom domain जुड़ा (उदा. `files.nasven.com`), जो `R2_PUBLIC_BASE_URL` है। केवल `public/` keys। r2.dev बंद |

- API token: दोनों buckets पर **Object Read & Write**, और कुछ नहीं (Admin, bucket बनाना/हटाना, account-wide अधिकार नहीं)। Token केवल इन दो buckets तक सीमित करें।
- `R2_PUBLIC_BUCKET` वैकल्पिक है। न हो तो public upload साफ़ त्रुटि (503) देता है और private काम चलता रहता है। `R2_PUBLIC_BASE_URL` बिना `R2_PUBLIC_BUCKET` के स्वीकार नहीं होता, और `R2_PUBLIC_BUCKET` का मान `R2_BUCKET` के बराबर नहीं हो सकता।
- Browser से presigned URL सीधे खोलने (fetch/XHR) के लिए private bucket पर CORS चाहिए: `AllowedMethods: ["GET"]`, `AllowedOrigins`: केवल `ALLOWED_ORIGINS` वाले domains, `AllowedHeaders: []`। केवल नया tab/`<a>` से खोलने पर CORS ज़रूरी नहीं।
- Heavy worker के `heavy-worker-vars` में भी वही `R2_BUCKET` और (public रिपोर्ट चाहिए तो) `R2_PUBLIC_BUCKET` रखें।

### 5. Variables JSON देखें और पूरा करें

**Secret Manager → `nasven-system-production-core-api-vars` → New version** में JSON डालें। कम से कम ये keys ज़रूरी हैं:

```json
{
  "API_PUBLIC_URL": "https://api.nasven.com",
  "OIDC_ISSUER": "https://api.nasven.com",
  "ALLOWED_ORIGINS": "https://astrology.nasven.com,https://account.nasven.com",
  "ACCOUNT_LOGIN_URL": "https://account.nasven.com/login",
  "R2_ACCOUNT_ID": "<cloudflare account id>",
  "R2_BUCKET": "<private bucket>",
  "R2_PUBLIC_BUCKET": "<public bucket, वैकल्पिक>",
  "R2_PUBLIC_BASE_URL": "https://files.nasven.com"
}
```

- बाकी मान्य keys `core-api-runtime.json` → `variables.optional` में हैं।
- अनजान key या secret का नाम डालने पर deploy रुक जाएगा।
- `ALLOWED_ORIGINS` और `ACCOUNT_LOGIN_URL` की असली values VPS की मौजूदा `.env` से मिलाकर भरें।

### 6. पहले staging

1. Neon में staging के लिए अलग branch या database बनाएँ। Production data staging में न जाए।
2. Staging secrets (`nasven-system-staging-*`) step 4 की तरह डालें। अनिवार्य सूची `core-api-runtime.json` में `"required": true` वाले नाम हैं।
   - JWT, `MIGRATION_ADMIN_SECRET` और `PORTAL_ENCRYPTION_KEY` के लिए staging में नए मान बनाएँ: `openssl rand -hex 32`।
3. Staging vars JSON भी भरें। Bucket production से अलग हो, क्योंकि preflight `nasven-media` को staging में नहीं मानता।
4. Actions → **Deploy Core API to Cloud Run** → `staging`। Staging सेवा private है, और smoke test Google identity token से चलता है।

### 7. फिर production

Service पहले से हो तो हर deploy तीन अलग run में, हर run पर `production` environment की approval:

| Run | Inputs | असर |
| --- | --- | --- |
| 1. Deploy | `promote=none` (डिफ़ॉल्ट) | image build, नई revision **बिना traffic** और tag `candidate` के साथ, tagged URL पर smoke। Traffic नहीं बदलता, tag अंत में हटता है। Summary में revision का नाम छपता है |
| 2. Canary | `promote=10`, `promote_revision=<नाम>` | rebuild नहीं। Tag फिर लगता है, smoke दोबारा, नई revision को 10% और पिछली को 90%, फिर service URL पर smoke |
| 3. पूरा | `promote=100`, `promote_revision=<नाम>` | वही जाँच, फिर 100% |

Smoke test (`core_smoke.py`): `/live` और `/health` पर 200, और `/.well-known/openid-configuration` का `issuer` ठीक `https://api.nasven.com` (registry में production के `expected_issuer`)। Token/body कभी नहीं छपते। किसी भी विफलता पर workflow पिछली (traffic वाली) revision को 100% लौटाता है और tag हटाता है। एक-command rollback (summary में भी छपता है):

```bash
gcloud run services update-traffic nasven-core-api --region asia-south1 --to-revisions <पिछली-revision>=100
```

ध्यान: tag वाला URL production DB से जुड़ी नई revision तक जाता है और सेवा सार्वजनिक है, इसलिए tag केवल run के दौरान रहता है। पहली deploy (service न हो) पहले जैसी है: revision तुरंत 100% लेती है।

Production सेवा सार्वजनिक (`--allow-unauthenticated`) है, पर application का अपना auth लागू रहता है।

### 8. Domain cutover (अलग क़दम, अभी नहीं)

`asia-south1` में Cloud Run domain mapping उपलब्ध नहीं है। `api.nasven.com` को Cloud Run पर ले जाने के लिए इनमें से एक चुनना होगा:
- Global external Application Load Balancer (मासिक fixed लागत)।
- Cloudflare से proxy।

यह निर्णय smoke test हरा होने के बाद लेंगे। तब तक VPS वाला `api.nasven.com` वैसे ही चलता रहेगा।

## Rollback

- **Deploy या promote विफल होने पर:** workflow traffic अपने-आप पिछली (पहले traffic वाली) revision पर लौटा देता है और `candidate` tag हटा देता है।
- **हाथ से:**

  ```bash
  gcloud run revisions list --service nasven-core-api --region asia-south1
  gcloud run services update-traffic nasven-core-api --region asia-south1 --to-revisions <revision>=100
  ```

- **VPS पर आपात वापसी:** GitHub variable `VPS_DEPLOY_ENABLED=true` करें, फिर `deploy-vps.yml` चलाएँ। बाकी समय यह रास्ता बंद रहता है।

## Secret Manager से GitHub sync

Actions → `sync-github-dry-run` पहले चलाएँ। यह बताता है कि GitHub में कौन-से नाम लिखे जाएँगे। `sync-github-apply` चलाने पर production Secret Manager के values GitHub secrets और variables में लिख दिए जाते हैं।

इसके लिए एक fine-grained GitHub token चाहिए:
- repository: केवल `nasven-system`
- permissions: **Secrets: Read and write**, **Variables: Read and write**

उसे Cloud Shell में डालें:

```bash
add nasven-system-github-sync-token
```

## अभी बाकी (अगले PR)

- ~~Event outbox के लिए Cloud Scheduler से authenticated tick (#956 का रास्ता)।~~ **Superseded:** OIDC-authenticated Cloud Scheduler jobs (paused बनते हैं, deploy नहीं हुए) `scheduler-runbook.md` और `bootstrap.sh` section 8 में हैं।
- Schema migration के लिए Cloud Run Job (startup पर migration नहीं चलता)।
- ~~Heavy worker (WeasyPrint) पर निर्णय बाकी।~~ **Superseded 2027-01-02:** worker का private Cloud Run + Cloud Tasks रास्ता code और runbook में तैयार है (deploy नहीं हुआ), देखें `heavy-worker-runbook.md`। LiveKit keys का Director निर्णय (1 जनवरी 2027): `required:false` (defer) — असली keys बाद में अलग PR/seed से आएँगी; तब तक LiveKit-सुविधाएँ fail-closed रहती हैं।
- `ADMIN_ALLOWED_IPS` wildcard था, इसलिए seed ने reject किया; असली literal IP/CIDR सूची owner से secure prompt पर लेकर version add करना है।
- Required vars (`API_PUBLIC_URL`, `OIDC_ISSUER`, `ALLOWED_ORIGINS`, `ACCOUNT_LOGIN_URL`) README defaults से भरे गए (Director अनुमोदित); असली VPS `.env` मिलने पर मिलान करना है।
- Firebase: केवल FCM। `FIREBASE_SERVICE_ACCOUNT_JSON` Secret Manager में रहेगा।
- Catalyst QuickML/AppSail: adapter अभी simulated है। असली endpoint और कार्य तय होने पर अलग PR आएगा।

## Heavy worker (Cloud Run + Cloud Tasks)

स्थिति (2027-01-02): **Built, not Deployed।** कोई cloud resource नहीं बना है।

- `core-api-runtime.json` का `heavy_worker` section worker की सेवा, service accounts, queue और सीमाएँ तय करता है।
- Worker private है (deploy कभी public flag नहीं देता; workflow `allUsers` मिलने पर fail होता है): Cloud Run IAM के बाद worker खुद Google ID token जाँचता है (audience, Core runtime account, `email_verified`)। Worker deployer के पास `run.admin` नहीं, केवल worker service की IAM policy में दिया गया custom role है (create, delete, setIamPolicy, invoke नहीं)।
- Core में `JOB_DISPATCH_MODE` अनसेट या `direct` रहने तक VPS वाला रास्ता ही चलता है।
- `bootstrap.sh --component worker --env <env>` worker accounts, queue और IAM जोड़ता है (default plan, दोबारा चलाना सुरक्षित)। Worker runtime account को केवल उसी env की Core service पर `run.invoker` मिलता है (claim/callback)। Cloud Tasks API केवल `ENABLE_CLOUD_TASKS_API=1` देने पर चालू होती है।
- हर cloud क़दम और उसके founder-approval points: `heavy-worker-runbook.md`।

## Scheduler switch और LiveKit (C0)

- `IN_PROCESS_SCHEDULER=on|off` (core `env.scheduler.ts`): outbox का in-process timer कौन चलाए। VPS पर डिफ़ॉल्ट `on` (आज जैसा)। Cloud Run (`PLATFORM=cloud-run`, `K_SERVICE`, `CLOUD_RUN_JOB`) और Workers पर हमेशा बंद; वहाँ `on` अनदेखा होकर चेतावनी देता है। अज्ञात मान पर timer बंद और startup warning (दोहरा लेखक नहीं)। `core-api-vars` में यह केवल `off` (या अनुपस्थित) स्वीकार होता है। Cutover पर VPS `.env` में `IN_PROCESS_SCHEDULER=off` और `docker compose up -d api` (केवल restart `.env` दोबारा नहीं पढ़ता), देखें `scheduler-runbook.md` §5।
- `LIVEKIT_URL` `core-api-vars` में रहता है (LiveKit Cloud: `wss://<project>.livekit.cloud`); `validate_vars` इसमें host-allowlist नहीं लगाता। `env.ts` का production default `wss://livekit.nasven.com` केवल तब लगता है जब `LIVEKIT_URL` अनुपस्थित हो। `LIVEKIT_API_KEY/SECRET`, `JOB_CALLBACK_SECRET`, `JOB_RECONCILE_SECRET` तभी जुड़ते हैं जब Secret Manager में enabled version हो; नहीं हो तो छूटते हैं (cloud-tasks dispatch में JOB_* अनिवार्य)।
