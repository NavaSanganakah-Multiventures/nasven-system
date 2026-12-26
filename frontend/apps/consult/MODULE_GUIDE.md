# Module Guide: NASVEN Consult (`consult`)

**Scope:** Consultation web experience, distinct from the astrology calculation app and account service. **IMPLEMENTED (source contract):** consultation pages and central API client components exist. **PARTIAL:** independent validation of booking, consultation delivery, payments and actual release is separate; this guide does not promise completed services.

## App boundary

- [Home](app/page.tsx), [astrologer detail](app/astrologers/%5Bid%5D/page.tsx), [appointments](app/appointments/page.tsx) and [portal](app/portal/page.tsx) are present. [Astrologer card](components/AstrologerCard.tsx), [call join](components/CallJoin.tsx) and [call room](components/CallRoom.tsx) are UI components, not evidence of working live calls.
- [API client](lib/api-client.ts) and [astrologer client](lib/astrologers.ts) connect the UI to platform contracts; [astrology backend documentation](../../../backend/docs/astrology.md) is the related reference. Appointment/identity/payment decisions remain backend-owned.
- Preserve educational interpretation and uncertainty under [Rule 20](../../../rules/20-corporate-compliance-and-vedic-iks.md), shared UI under [Rule 25](../../../rules/25-ui-design-system.md), and existing [app guidance](AGENTS.md). Do not assert deterministic outcomes, provider availability or successful delivery based solely on page presence.

## Local verification

From the app directory:

```bash
npm ci --legacy-peer-deps
npx tsc --noEmit
npm run lint
npm run build
npm run dev
```

[package.json](package.json) defines Next development and start on local port 3106; the build uses webpack. Use isolated synthetic records and mocked dependencies to verify UI flows. Never submit live appointments or start real calls just to validate documentation.

**Known verification blocker:** Current affected frontend CI (51642377240) passes TypeScript but fails lint (11 errors / 3 warnings); its build step is skipped. These declared commands remain required verification, not a passing baseline. Correct the existing app lint findings and rerun CI rather than bypassing them.

## Runtime and release

[Hostname mapping](../../../scripts/frontend/hostname-for.sh) configures `consult.astro.nasven.com`. [Next config](next.config.ts) and [shared Worker deployment workflow](../../../.github/workflows/deploy-frontend.yml) provide OpenNext packaging; frontend is not a Vercel or VPS deployment. [Affected frontend checks](../../../.github/workflows/frontend-checks.yml) provide selected type/lint/build evidence. Required green CI, reviewed PR and Director-authorized merge are release policy; verify actual evidence and service readiness separately.

Remaining evidence: supported appointment lifecycle and consultation contracts, synthetic UI/API regression, operational and release confirmation.
