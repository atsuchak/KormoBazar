-- Runs on every start, so each statement must be safe to repeat.

-- AWAITING_PAYMENT (owner accepted) -> CONFIRMED (deposit paid) -> HANDOVER_SUBMITTED (owner took photos) -> IN_USE (renter agreed)
-- -> RETURN_SUBMITTED (renter took photos) -> COMPLETED (owner agreed, or no answer).
-- Or RETURN_SUBMITTED -> DISPUTED (owner reported damage) -> COMPLETED (an admin decided), see migration 033.
ALTER TABLE machine_rentals DROP CONSTRAINT IF EXISTS machine_rentals_status_check;
ALTER TABLE machine_rentals ADD CONSTRAINT machine_rentals_status_check CHECK (status IN
    ('REQUESTED', 'AWAITING_PAYMENT', 'CONFIRMED', 'HANDOVER_SUBMITTED', 'IN_USE', 'RETURN_SUBMITTED', 'DISPUTED',
     'COMPLETED', 'DECLINED', 'CANCELLED', 'EXPIRED'));
ALTER TABLE machine_rentals DROP CONSTRAINT IF EXISTS no_overlapping_rentals;
ALTER TABLE machine_rentals ADD CONSTRAINT no_overlapping_rentals EXCLUDE USING gist
    (machine_id WITH =, tstzrange(start_at, end_at) WITH &&)
    WHERE (status IN ('AWAITING_PAYMENT', 'CONFIRMED', 'HANDOVER_SUBMITTED', 'IN_USE', 'RETURN_SUBMITTED', 'DISPUTED'));
-- When the renter gave the machine back. The late fee counts up to here.
ALTER TABLE machine_rentals ADD COLUMN IF NOT EXISTS return_submitted_at TIMESTAMPTZ;
ALTER TABLE machine_rentals ADD COLUMN IF NOT EXISTS overdue_notified BOOLEAN NOT NULL DEFAULT FALSE;

-- Photos from the camera in the app, always JPEG. Only the two sides of the rental can see them.
CREATE TABLE IF NOT EXISTS machine_rental_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rental_id BIGINT NOT NULL REFERENCES machine_rentals(id) ON DELETE CASCADE,
    stage VARCHAR(10) NOT NULL CHECK (stage IN ('HANDOVER', 'RETURN')),
    position INTEGER NOT NULL,
    data BYTEA NOT NULL,
    taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (rental_id, stage, position)
);

-- Apart from the reviews of work, so a machine does not change the rating of its owner as a worker.
CREATE TABLE IF NOT EXISTS machine_rental_reviews (
    rental_id BIGINT NOT NULL REFERENCES machine_rentals(id) ON DELETE CASCADE,
    reviewer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reviewee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (rental_id, reviewer_id)
);
CREATE INDEX IF NOT EXISTS idx_machine_rental_reviews_reviewee ON machine_rental_reviews (reviewee_id);

-- A message belongs to work or to a rental.
ALTER TABLE chat_messages ALTER COLUMN request_id DROP NOT NULL;
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS rental_id BIGINT REFERENCES machine_rentals(id) ON DELETE CASCADE;
ALTER TABLE chat_messages DROP CONSTRAINT IF EXISTS chat_messages_one_source;
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_one_source CHECK (num_nonnulls(request_id, rental_id) = 1);
CREATE INDEX IF NOT EXISTS idx_chat_messages_rental ON chat_messages (rental_id, id DESC) WHERE rental_id IS NOT NULL;
