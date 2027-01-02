-- 0114: durable QuickML spend ledger (plan/catalyst-quickml-cost-and-eval.md section 5).
-- Additive only. 0112 and 0113 are reserved by open PRs.
-- Money is stored as integer micro-rupees (1 INR = 1,000,000) to avoid float drift.
-- No prompt, response, token or personal text is stored: only ids and counts.
CREATE TABLE IF NOT EXISTS quickml_usage_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    usage_day DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
    user_id TEXT NOT NULL CHECK (char_length(user_id) BETWEEN 1 AND 128),
    org_id TEXT NOT NULL CHECK (char_length(org_id) BETWEEN 1 AND 128),
    status TEXT NOT NULL DEFAULT 'RESERVED' CHECK (status IN ('RESERVED', 'SETTLED', 'UNKNOWN')),
    cost_micro_inr BIGINT NOT NULL CHECK (cost_micro_inr >= 0),
    total_tokens BIGINT NOT NULL CHECK (total_tokens >= 0),
    prompt_tokens BIGINT CHECK (prompt_tokens IS NULL OR prompt_tokens >= 0),
    completion_tokens BIGINT CHECK (completion_tokens IS NULL OR completion_tokens >= 0),
    settled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_quickml_usage_ledger_day ON quickml_usage_ledger (usage_day);
CREATE INDEX IF NOT EXISTS idx_quickml_usage_ledger_day_user ON quickml_usage_ledger (usage_day, user_id);
CREATE INDEX IF NOT EXISTS idx_quickml_usage_ledger_day_org ON quickml_usage_ledger (usage_day, org_id);
