-- Runs on every start, so each statement must be safe to repeat.

-- Either side can say that the work is done. The other side then has to agree.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS completion_submitted_by BIGINT REFERENCES users(id);
-- Until now only the worker could say it.
UPDATE work_requests SET completion_submitted_by = assigned_worker_id
WHERE completion_submitted_at IS NOT NULL AND completion_submitted_by IS NULL;
