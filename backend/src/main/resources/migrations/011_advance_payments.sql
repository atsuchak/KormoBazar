-- Bookings at the worker's own price, and SSLCommerz payments for advance bookings.
-- Runs on every start, so each statement must be safe to repeat.

-- True when the customer took the listed price, so the worker was never asked.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS auto_accepted BOOLEAN NOT NULL DEFAULT FALSE;

-- NEEDS_REVIEW: the money arrived, but it could not confirm the booking. Someone has to refund or rebook.
CREATE TABLE IF NOT EXISTS advance_payments (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT NOT NULL REFERENCES work_requests(id) ON DELETE RESTRICT,
    payer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    tran_id VARCHAR(30) NOT NULL UNIQUE,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    currency CHAR(3) NOT NULL DEFAULT 'BDT',
    status VARCHAR(20) NOT NULL DEFAULT 'INITIATED' CHECK (status IN ('INITIATED', 'PAID', 'NEEDS_REVIEW', 'FAILED')),
    val_id VARCHAR(100) UNIQUE,
    bank_tran_id VARCHAR(100),
    method VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_advance_payments_request ON advance_payments (request_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_advance_payments_one_paid ON advance_payments (request_id) WHERE status = 'PAID';
