# Client Website Scraper — Setup Plan (Open-Source, Online Workflow)

**Date:** 2026-12-14 · **Status:** PLAN (approval pending — no deployment yet)
**Goal:** Clients की websites design/development के काम के लिए किसी भी
website (client / reference / competitor) को online scrape + audit करके
पूरा design-work online करना — सिर्फ़ हमारी websites तक सीमित नहीं।

## 1. काम क्या होगा (Client Workflow)

1. Client की website का URL लें
2. Scraper से पूरी site निकालें: content (markdown), सभी internal/external
   links, images/media list, page screenshots
3. Link audit: कौन से links broken हैं, redirects कहाँ हैं (Lychee/Linkinator/Muffet)
4. Quality audit: Lighthouse से speed/SEO/accessibility score
5. इन outputs से design brief / redesign content तैयार करें — पूरा काम
   browser से online, बिना client site का access लिए

## 2. Recommended Open-Source Stack (सब GitHub पर free)

| Layer | Tool (GitHub) | काम | VPS load |
|---|---|---|---|
| Content scraping (primary) | **Crawl4AI** `unclecode/crawl4ai` | किसी भी URL → markdown + links + media + screenshot; deep-crawl पूरी site follow करता है; built-in web **Playground UI** + monitoring dashboard | Medium (official min 4GB container) |
| Heavy/batch crawling (Phase 3, optional) | **Firecrawl** `firecrawl/firecrawl` | API + job queue से बड़ी sites crawl, search/extract APIs | High (official compose: api 8G + playwright 4G limits — tuning ज़रूरी) |
| Link audit | **Lychee** `lycheeverse/lychee` (✔ already weekly workflow live) + **Linkinator** `tinovyatkin/linkinator` / **Muffet** `raviqqe/muffet` (on-demand client-site crawl audit) | Broken links, redirects | Low (Lychee/Muffet) – Medium (Linkinator) |
| Quality audit | **Lighthouse** (built-in) + भविष्य में **axe-core** (`dequelabs/axe-core`) | SEO/a11y/perf scores | Low |
| Browser automation | **Playwright** `microsoft/playwright` | JS-heavy client sites के screenshots/interactions | Medium–High |

*Frameworks (Scrapy `scrapy/scrapy`) custom-crawler code के लिए Phase 3+ में,
जब कोई client site बहुत बड़ी/खास हो। Screaming Frog का कोई true open-source
clone नहीं है — Linkinator + Lighthouse combo वही काम करता है।*

## 3. VPS Plan (निर्णय बाक़ी)

| Option | Spec | Crawl4AI | Firecrawl | Production risk |
|---|---|---|---|---|
| A. Current VPS upgrade | 6GB RAM / 2 CPU (production के साथ shared) | ✅ mem_limit 3G के साथ | ⚠️ limits घटाकर (api 2G + playwright 2G) | Medium — crawl spike production CPU/RAM खा सकता है; limits अनिवार्य |
| B. **Dedicated scraper VPS (recommended)** | 8GB RAM / 4 vCPU, production से अलग | ✅ आराम से | ✅ tuned limits के साथ | **Zero** — production प्रभावित नहीं |
| C. बड़ा shared VPS | 16GB RAM / 4–8 vCPU | ✅ | ✅ officiallimits के साथ | Low |

**Recommendation: Option B** — client-work का scraper production से अलग VPS
पर। कारण: client sites कभी-कभी भारी/JS-heavy होती हैं; production API कभी
disturb न हो। लागत ज़्यादा हो तो Option A से शुरू करके B पर move कर सकते हैं
(setup docker-compose है, migration = नई machine पर compose up)।

## 4. Security (अनिवार्य)

- Scraper **loopback-only** (`127.0.0.1`) bind होगा — public port कभी नहीं
- Crawl4AI 0.9+ में **API token अनिवार्य** (बिना token server unreachable रहता है)
- Access: SSH tunnel (`ssh -L 11235:127.0.0.1:11235 vps`) या Caddy पर
  authenticated route — playground UI उसी tunnel में खुलेगा
- Per-client crawl limits: `max_pages` cap, off-peak timing, container
  `mem_limit`/`cpus` caps (draft compose में लगे हैं)
- Unauthenticated public scraper = SSRF/abuse risk — कभी expose न करें

## 5. Phases

- **Phase 1 (approval के बाद):** Crawl4AI docker-compose VPS पर —
  draft तैयार है (`infrastructure/scraper/`, uncommitted): single container,
  mem_limit 3G, cpus 1.5, loopback-only, token-mandatory. 1–2 sample
  client URLs से test (markdown + links + screenshot + deep crawl)।
- **Phase 2:** Client-work SOP — URL → deep crawl → link audit
  (Lychee/Linkinator) → Lighthouse report → design brief template।
- **Phase 3 (optional):** बड़ी/bulk client sites के लिए Firecrawl —
  तभी जब dedicated VPS (Option B/C) हो।
- **Phase 4:** Team training + per-client limits/cost tracking।

## 6. निर्णय जो आपसे चाहिए

1. **VPS:** Option A (6GB shared से शुरू) या B (अलग 8GB scraper VPS)?
2. **Primary tool:** Crawl4AI (recommended) या Firecrawl से शुरू करें?
3. **Access:** SSH tunnel ही काफ़ी है, या domain (जैसे `scraper.nasven.com`)
   पर login के साथ खोलें?
