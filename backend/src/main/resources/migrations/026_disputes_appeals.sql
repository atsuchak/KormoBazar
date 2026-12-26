-- Runs on every start, so each statement must be safe to repeat.

-- What the other side said no to. An admin needs it to complete the work later, see disputes.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS rejected_submitted_at TIMESTAMPTZ;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS rejected_submitted_by BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS rejected_extra_minutes INTEGER;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS rejected_extra_amount NUMERIC(12, 2);
-- Set while an admin decides. The status stays CONFIRMED, but nobody else can change the work. It is on this row and
-- not only in disputes, so a timer that waits for the row sees it.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS disputed_at TIMESTAMPTZ;

-- The two sides do not agree whether the work is done. Only admins read the statements.
CREATE TABLE IF NOT EXISTS disputes (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT NOT NULL UNIQUE REFERENCES work_requests(id) ON DELETE CASCADE,
    opened_by_worker BOOLEAN NOT NULL,
    customer_statement VARCHAR(1000),
    worker_statement VARCHAR(1000),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN
        ('OPEN', 'COMPLETED', 'COMPLETED_WITH_EXTRA', 'CUSTOMER_FAULT', 'WORKER_FAULT')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_disputes_open ON disputes (id) WHERE status = 'OPEN';

-- An accepted appeal: the no-show no longer counts for the ranking or the radius of the machines.
ALTER TABLE work_request_history ADD COLUMN IF NOT EXISTS excused BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE machine_rental_history ADD COLUMN IF NOT EXISTS excused BOOLEAN NOT NULL DEFAULT FALSE;

-- Someone who was marked as a no-show disagrees. Once for each case.
CREATE TABLE IF NOT EXISTS no_show_appeals (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT UNIQUE REFERENCES work_requests(id) ON DELETE CASCADE,
    rental_id BIGINT UNIQUE REFERENCES machine_rentals(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    statement VARCHAR(1000) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ACCEPTED', 'REJECTED')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (num_nonnulls(request_id, rental_id) = 1)
);
CREATE INDEX IF NOT EXISTS idx_no_show_appeals_open ON no_show_appeals (id) WHERE status = 'OPEN';
