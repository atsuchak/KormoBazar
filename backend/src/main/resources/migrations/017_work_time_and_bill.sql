-- Runs on every start, so each statement must be safe to repeat.

-- When the worker started at the place of work. Null when nobody pressed the button, then there is no extra time.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS work_started_at TIMESTAMPTZ;
-- Worked out when one side says that the work is done, and removed again when the other side disagrees.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS extra_minutes INTEGER;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS extra_amount NUMERIC(14, 2);
