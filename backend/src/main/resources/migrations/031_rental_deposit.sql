-- Runs on every start, so each statement must be safe to repeat.

-- An accepted rental is AWAITING_PAYMENT until the deposit is paid, see migration 020 for the status itself.
-- pay_by stays afterwards, so an EXPIRED rental shows whether the answer or the payment was missing.
ALTER TABLE machine_rentals ADD COLUMN IF NOT EXISTS pay_by TIMESTAMPTZ;

-- A payment is the advance of work or the deposit of a rental.
ALTER TABLE advance_payments ALTER COLUMN request_id DROP NOT NULL;
ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS rental_id BIGINT REFERENCES machine_rentals(id) ON DELETE RESTRICT;
ALTER TABLE advance_payments DROP CONSTRAINT IF EXISTS advance_payments_one_source;
ALTER TABLE advance_payments ADD CONSTRAINT advance_payments_one_source CHECK (num_nonnulls(request_id, rental_id) = 1);
CREATE INDEX IF NOT EXISTS idx_advance_payments_rental ON advance_payments (rental_id) WHERE rental_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_advance_payments_one_deposit ON advance_payments (rental_id) WHERE status = 'PAID';
