-- Runs on every start, so each statement must be safe to repeat.

-- Set when the worker of a live request cancelled and the search started again. Each request is replaced once.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS replaces_id BIGINT REFERENCES work_requests(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_work_requests_replaces ON work_requests (replaces_id) WHERE replaces_id IS NOT NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS bkash_number VARCHAR(11);

-- REFUNDED: a correct payment that came too late or twice, so all of it goes back.
-- CLOSED: an admin found that a payment in review was not valid.
ALTER TABLE advance_payments DROP CONSTRAINT IF EXISTS advance_payments_status_check;
ALTER TABLE advance_payments ADD CONSTRAINT advance_payments_status_check
    CHECK (status IN ('INITIATED', 'PAID', 'NEEDS_REVIEW', 'FAILED', 'REFUNDED', 'CLOSED'));

-- Who gets how much of an advance. What is left of the payment stays with KormoBazar.
-- sent_at stays null until the user has saved a bKash number.
CREATE TABLE IF NOT EXISTS payouts (
    id BIGSERIAL PRIMARY KEY,
    payment_id BIGINT NOT NULL REFERENCES advance_payments(id) ON DELETE RESTRICT,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    bkash_number VARCHAR(11),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (payment_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_payouts_waiting ON payouts (user_id) WHERE sent_at IS NULL;
