# Phase 0 — Docs publication lifecycle evidence (Pass 4)

**Audited baseline:** main `746bd852e8d1bc87d0b830666e8e623ff53d067c`, 2026-12-25 IST. Partial classification only, not an API, security, or release certification.

The portal's `frontend/apps/docs/next.config.ts` copies the flat canonical `backend/docs/*.md` into generated content at config load; `lib/source.ts` loads that collection. The page, sidebar and search use that source, so a historical body notice alone does not necessarily label default navigation/search results. The audit counted 31 canonical Markdown files in the exact baseline.

| Evidence class | Count | Source evidence |
|---|---:|---|
| D3/D4 explicitly retired | 8 | ai-staff, books, crm, desk, lms, marketplace, portal, portal-verification-2026-11-17 |
| Phase 1 explicitly archived | 1 | supabase-integration |
| No explicit archive marker in opening notice | 22 | Other canonical files, including index; their feature status, owner and publication suitability are not established by this check. |

No archive marker was inferred from a repository or route name. The nine legacy pages retain their original slugs and historical bodies. The eight D3/D4 pages are proposed in PR #792 with explicit frontmatter labels; the Phase 1 page is addressed separately in this pass, with a current-policy notice. Neither proposal changes functionality, reactivates legacy modules or controls access.

**Verification boundary:** PR #792's isolated local Docs build had 35/35 generated pages and verified all eight archive titles in HTML heading/title, sidebar and search, without production access. Each independent change must have its own CI and review. Metadata and visible notices are not access controls. The audit has not established that all 22 unclassified pages are authoritative or intended for public consumption. Further source-backed semantic verification and Director-approved publication review remain separate work.
