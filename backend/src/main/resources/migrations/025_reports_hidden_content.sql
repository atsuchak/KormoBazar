-- Runs on every start, so each statement must be safe to repeat.

-- An admin took it off the market. Only the owner still sees it, with the reason.
ALTER TABLE service_offerings ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
ALTER TABLE service_offerings ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);
ALTER TABLE machines ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
ALTER TABLE machines ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);

-- Complaints of users. target_id has no foreign key, since it points at different tables. The snapshot is the content
-- as it was reported, so changing or deleting it afterwards does not help.
CREATE TABLE IF NOT EXISTS reports (
    id BIGSERIAL PRIMARY KEY,
    reporter_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    reported_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('USER', 'REVIEW', 'CHAT', 'GIG', 'JOB_POST', 'MACHINE')),
    target_id BIGINT NOT NULL,
    reason VARCHAR(20) NOT NULL,
    note VARCHAR(500),
    snapshot JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DISMISSED', 'HIDDEN', 'WARNED', 'SUSPENDED')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_one_open ON reports (reporter_id, target_type, target_id) WHERE status = 'OPEN';
CREATE INDEX IF NOT EXISTS idx_reports_open ON reports (id) WHERE status = 'OPEN';
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports (target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_reports_reported ON reports (reported_id);
