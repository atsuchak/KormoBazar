-- Runs on every start, so each statement must be safe to repeat.

-- Why a request was cancelled. The note is only filled for the reason OTHER.
ALTER TABLE work_request_history ADD COLUMN IF NOT EXISTS cancel_reason VARCHAR(30);
ALTER TABLE work_request_history ADD COLUMN IF NOT EXISTS cancel_note VARCHAR(300);
-- Matching counts the cancellations of every worker nearby.
CREATE INDEX IF NOT EXISTS idx_work_request_history_request ON work_request_history (request_id);
