# Security policy

## Reporting a vulnerability

Write to **info@nasven.com** with the subject `SECURITY` and enough detail to
reproduce the issue. Please do not open a public issue for a security problem,
and do not test against data that is not yours.

We acknowledge within 3 working days and aim to fix a confirmed issue within 30
days, faster where the exposure is live. We will credit you in the fix commit
unless you ask us not to.

## Scope

This repository covers the Nasven platform (backend services, web apps, the
NASVEN Jyotish Android app) and its infrastructure definitions.

Out of scope: findings that need physical access to a device, social
engineering, denial of service by volume, and reports produced solely by an
automated scanner without a demonstrated impact.

## Secrets

This repository holds no credentials. Every value the services need lives in
GitHub repository secrets. If you find what looks like a live key in the code or
in the history, treat it as urgent and mail us — we rotate first and clean up
after, because a value that reached a commit is already public.

See `rules/19-no-secrets-in-repo.md` for how we keep it that way.
