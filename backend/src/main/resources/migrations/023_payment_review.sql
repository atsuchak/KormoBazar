-- Runs on every start, so each statement must be safe to repeat.

-- What the gateway said about the money that arrived. Null for payments from before, or when nothing arrived.
-- The status CLOSED is in migration 016, which sets the check on every start.
ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS gateway_amount NUMERIC(14, 2);
ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS gateway_currency VARCHAR(10);
ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS gateway_risky BOOLEAN;
CREATE INDEX IF NOT EXISTS idx_advance_payments_review ON advance_payments (id) WHERE status = 'NEEDS_REVIEW';
CREATE INDEX IF NOT EXISTS idx_advance_payments_paid_at ON advance_payments (paid_at) WHERE paid_at IS NOT NULL;
