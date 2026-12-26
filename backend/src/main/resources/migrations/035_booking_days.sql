-- Runs on every start, so each statement must be safe to repeat.

-- Days of one worker that were booked together and share one advance. It is the id of the first of them, and null for a single day.
-- The payment always belongs to the last of these days that is still to be done, see PaymentRepository.moveToLastDay.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS group_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_work_requests_group ON work_requests (group_id) WHERE group_id IS NOT NULL;
