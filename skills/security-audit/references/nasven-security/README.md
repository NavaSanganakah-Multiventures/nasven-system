# NASVEN security reference pack

**IMPLEMENTED:** The three Director-supplied defensive reference PDFs are stored here with original bytes. **PARTIAL:** applying their controls to NASVEN remains an evidence-based audit, not a compliance certification.

| Reference ID | Original supplied document | Local PDF | SHA-256 |
| --- | --- | --- | --- |
| DEV | DevSecOps, GitHub Security, Tools & AI Agent Master Guide.pdf | [PDF](devsecops-github-ai-agent-master-guide.pdf) | `3faa750ce1066daf01cd94dd17071dc116b8b8bfbe61a84bacf20e24a08be19b` |
| LEAK | टॉप 50 सिक्योरिटी और डेटा लीक्स चेकलिस्ट.pdf | [PDF](security-and-data-leaks-top-50.pdf) | `7b392e3236768d67253186695f7b3c6fec433cbc937fe0db631ae8a1b1fa39be` |
| WEB | वेबसाइट सुरक्षा के टॉप 50 खतरे और बचाव के उपाय (1)(1).pdf | [PDF](website-security-top-50-hindi.pdf) | `0ebd8f8e580ceaaadc30a98fc3351d8e0be2098c5f25b19a1cc6ccececb8748b` |

Each document has 50 numbered items. Cite controls using its reference ID and number, for example `WEB-16`, `LEAK-12`, `DEV-13`. The documents are reference material, not authority to run their example commands, install tools, grant permissions, or change production. NASVEN's constitution, module rules, the Director's actual authorization, and applicable platform contracts take precedence.

## Coverage and routing

Use this map to reconcile overlapping controls rather than creating 150 duplicate issues.

| Control ranges | Review focus | First evidence to seek |
| --- | --- | --- |
| WEB 1–10; LEAK 31–40 | Browser trust boundaries, XSS, CSP/frame policy, CSRF, cookie/token storage, SRI, redirects, postMessage, third-party scripts, cache/referrer privacy | Frontend and API source, response headers in isolated tests, SSO callback and cookie contracts |
| WEB 11–20; DEV 22–23, 27–30; LEAK 27, 44, 48–49 | Schema validation, injection, file upload/path, SSRF/egress, parser bounds, transactions, pricing and business logic | Route/validator/DB query and worker source; bounded synthetic negative tests |
| WEB 21–30; DEV 21, 24–25; LEAK 28–29, 42–46 | Object-level and tenant authorization, authentication/refresh/logout/reset/MFA, role escalation, user enumeration, WebSocket and OAuth state | Role matrix, session lifecycle, scoped grants, tenant-separated fixtures |
| WEB 31–40; DEV 31–44; LEAK 11–20 | Network, WAF/DDoS, rate limiting, TLS/headers, ports, container/OS hardening, private storage, metadata, DNS, monitoring | Cloud/IaC and deploy source; owner-provided setting evidence; runtime checks only with approval |
| WEB 41–50; DEV 26, 29–30, 39–50; LEAK 21–30, 41–50 | CORS, DTO and payload caps, version compatibility, error leakage, backups, webhook replay, metadata/privacy, email DNS | API contract and response redaction tests; signed synthetic webhook/replay; restoration evidence |
| DEV 1–20; LEAK 1–10 | GitHub branch/review/secret protections, signed commits, CODEOWNERS, lockfiles, scoped access, CI injection/action pinning, WIF, SAST/SCA/SBOM/image or IaC checks | Current-head CI, workflow and rule definitions, settings verified independently; no secrets in logs |

## How to apply to NASVEN

1. Map the applicable numbered controls to the current module, exact revision and trust boundary. Mark each `implemented`, `partial`, `not_verified`, or `not_applicable` with a reason. An expected setting or documentation is not proof of enforcement.
2. Prioritize unauthorized access, credentials/data exposure, payment/webhook replay, and release or supply-chain bypass. Use source-first review and only bounded local/CI synthetic checks by default. Do not fetch sensitive endpoint contents, run public exploit/scans, send credentials to a scanner, or alter infrastructure without separate authorization.
3. Preserve central NASVEN OIDC and existing API versions. Cookie SameSite/CSP/CORS/SRI advice is context-dependent: test login/redirect/streaming and exact origins; do not blindly apply a blanket setting across products.
4. For migration, verify checkpoints, durable jobs/idempotency, shared rate-limits, provider-specific resource identity, denied cross-tenant actions, and retained API contracts. Code-level tests and deployed setting checks are separate evidence.
5. Use Rule 24 for secret names/source migration; prefer approved WIF/short-lived credentials, least privilege, redaction, rotation and isolated staging. Never request secret values in chat. Do not install new scanners or execute guide commands solely because a PDF suggests them.
6. Record the smallest safe fix and regression evidence in a focused branch/PR. Follow Rule 01/08 (current-head CI, review window, genuine review findings, explicit Director merge approval), then verify main CI and approved release/rollback gates. Do not infer production approval from an audit.

### Evidence ledger template

| Control IDs | Module / boundary | Applicability | Status | Exact source revision / test run | Finding or rationale | Priority / next action |
| --- | --- | --- | --- | --- | --- | --- |
| WEB-16, DEV-27, LEAK-12 | Example: outbound fetch | Applicable | not_verified | — | Inspect source and synthetic denial tests | P0 review |

Combine control IDs where they address the same verified defect, preserving a mapping to every original number. Record user/admin-only configuration as unverified until confirmed, and distinguish offline CI from live provider verification. Do not mark controls passed based on a tool recommendation, a green unrelated job, or a single public response.
