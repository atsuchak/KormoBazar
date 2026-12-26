-- Runs on every start, so each statement must be safe to repeat.

-- Suspicious activity an admin has looked at. The key names the users and the latest event, so news makes a new hint.
CREATE TABLE IF NOT EXISTS checked_hints (
    hint_key TEXT PRIMARY KEY,
    checked_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The dashboard counts what happened in a period.
CREATE INDEX IF NOT EXISTS idx_work_requests_created ON work_requests (created_at);
CREATE INDEX IF NOT EXISTS idx_work_requests_completed ON work_requests (completed_at) WHERE completed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_work_request_history_created ON work_request_history (created_at);
CREATE INDEX IF NOT EXISTS idx_machine_rentals_created ON machine_rentals (created_at);
CREATE INDEX IF NOT EXISTS idx_users_bkash ON users (bkash_number) WHERE bkash_number IS NOT NULL;
