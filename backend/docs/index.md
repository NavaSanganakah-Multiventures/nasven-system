---
title: NASVEN Docs — होम
description: NASVEN के उपलब्ध module API और platform दस्तावेज़ — repository Markdown से build के समय प्रकाशित।
---

# NASVEN Docs

**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` (portal index page — individual linked documents carry their own lifecycle labels; retired/archived docs remain labeled as historical).

NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED की sovereign technology platform
का आधिकारिक दस्तावेज़ पोर्टल। यह पेज और बाकी सभी पेज `backend/docs/*.md` से
dev/build config के समय स्वतः mirror होते हैं — प्रकाशित पोर्टल बदलने के लिए सफल build और deployment आवश्यक हैं, manual copy नहीं।

## मुख्य अनुभाग

- **पहचान और सुरक्षा** — [Authentication](./auth.md), [OAuth / OIDC](./oauth.md),
  [Subscriptions](./subscriptions.md)
- **Vedic / IKS scope** — [Astrology](./astrology.md), [Vedic OS](./vedic-os.md),
  [Yagya](./yagya.md)
- **Platform** — [Architecture Roadmap](./architecture-roadmap.md),
  [Database Schema](./database-schema.md), [Storage](./storage.md),
  [Observability](./observability.md), [Worker](./worker.md)
- **AI** — [AI Providers](./ai-providers.md), [QuickML runbook](./quickml-runbook.md), [AI contributor guidance](./ai-system-prompt.md),
  [AI Staff (ऐतिहासिक)](./ai-staff.md), [Cowork](./cowork.md)
- **संचालन** — [Disaster Recovery](./disaster-recovery.md),
  [Integrations](./integrations.md), [Public API](./public.md)

खोज के लिए ऊपर search box (`Ctrl+K`) का उपयोग करें। हर पेज के URL
`docs.nasven.com/docs/<module>` pattern पर हैं।
