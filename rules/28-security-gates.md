# Rule 28 — Automated security gates

**PARTIAL** — repository checks are implemented. Enforcement requires GitHub
administrator activation. Rule 01 review, timing and merge requirements apply.

1. Every main PR runs Actionlint and offline Zizmor on the workflow files.
   Fail on lint errors, tool errors or additional high findings versus the
   target commit. Compare per path, rule, feature and occurrence count. Review
   existing findings in the job summary. Existing findings are debt, not approval.
2. Resolve failures on the current head. Never paste secrets into logs. Keep
   workflow permissions read-only and pin new third-party actions by commit.
3. **Optional future enforcement.** The current rollout reports failed checks without a merge lock. Only after separate authorization, in Settings → Rules → Rulesets import .github/rulesets/main-ci.json after
   verifying all named checks run on main PRs. Review and activate the rule
   targeting main. Keep other protections in force. Confirm an intentionally
   failing test PR is blocked. Require the API contract check once #920 lands.
   The file alone does not apply settings. The preset requires PRs and eight
   checks. Review timing and approval remain manual under Rule 01.
4. Developers can subscribe to GitHub Actions failure notifications. No outside
   notification service or AI provider is required.

5. After bootstrap the comparison runs the target version of the policy script.
   Review changes to the workflow itself and CODEOWNERS manually. A PR workflow
   cannot enforce its own integrity without external repository controls.
