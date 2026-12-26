-- Runs on every start, so each statement must be safe to repeat.

-- The owner says that the machine came back damaged. The rental is DISPUTED until an admin decides, see migration 020
-- for the status itself. What is approved is added to the rent.
CREATE TABLE IF NOT EXISTS rental_damage_claims (
    id BIGSERIAL PRIMARY KEY,
    rental_id BIGINT NOT NULL UNIQUE REFERENCES machine_rentals(id) ON DELETE CASCADE,
    owner_statement VARCHAR(1000),
    renter_statement VARCHAR(1000),
    claimed_amount NUMERIC(12, 2) NOT NULL CHECK (claimed_amount > 0),
    approved_amount NUMERIC(12, 2) CHECK (approved_amount > 0 AND approved_amount <= claimed_amount),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'APPROVED', 'REJECTED')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((status = 'APPROVED') = (approved_amount IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_rental_damage_claims_open ON rental_damage_claims (id) WHERE status = 'OPEN';

-- An owner who may no longer rent out disagrees, once for each block. block_history_id is the cancellation in
-- machine_rental_history that was one too many. After an accepted appeal only later cancellations count.
CREATE TABLE IF NOT EXISTS owner_appeals (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    block_history_id BIGINT NOT NULL,
    statement VARCHAR(1000) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ACCEPTED', 'REJECTED')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, block_history_id)
);
CREATE INDEX IF NOT EXISTS idx_owner_appeals_open ON owner_appeals (id) WHERE status = 'OPEN';
