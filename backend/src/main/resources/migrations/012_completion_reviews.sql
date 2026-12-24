-- Completed work and reviews. The COMPLETED status itself is in migration 010, which sets the check on every start.
-- Runs on every start, so each statement must be safe to repeat.

-- Set when the worker says the work is done. The booking stays CONFIRMED until the customer agrees.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS completion_submitted_at TIMESTAMPTZ;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- A review belongs to a booking of the old tables or to a work request, and each side reviews once.
ALTER TABLE reviews ALTER COLUMN booking_id DROP NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS request_id BIGINT REFERENCES work_requests(id) ON DELETE CASCADE;
ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_one_source;
ALTER TABLE reviews ADD CONSTRAINT reviews_one_source CHECK (num_nonnulls(booking_id, request_id) = 1);
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_request_reviewer ON reviews (request_id, reviewer_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews (reviewee_id);
