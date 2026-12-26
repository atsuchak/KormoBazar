-- Runs on every start, so each statement must be safe to repeat.

-- The owner says that the machine is overdue and not back. Admins then remind the renter.
ALTER TABLE machine_rentals ADD COLUMN IF NOT EXISTS not_back_reported_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_machine_rentals_not_back ON machine_rentals (id) WHERE not_back_reported_at IS NOT NULL;
