-- Direct and advance bookings, job posts by customers, notifications.
-- Runs on every start, so each statement must be safe to repeat.

-- kind LIVE rings nearby workers, DIRECT asks one chosen worker, JOB comes from an accepted application.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS kind VARCHAR(10) NOT NULL DEFAULT 'LIVE';
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS job_post_id BIGINT REFERENCES job_posts(id) ON DELETE RESTRICT;
ALTER TABLE work_requests DROP CONSTRAINT IF EXISTS work_requests_kind_check;
ALTER TABLE work_requests ADD CONSTRAINT work_requests_kind_check CHECK (kind IN ('LIVE', 'DIRECT', 'JOB'));
ALTER TABLE work_requests DROP CONSTRAINT IF EXISTS work_requests_status_check;
ALTER TABLE work_requests ADD CONSTRAINT work_requests_status_check CHECK (status IN
    ('OPEN', 'REQUESTED', 'HELD', 'AWAITING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'DECLINED', 'CANCELLED', 'EXPIRED'));

-- One live search per customer, and one unanswered booking per customer and worker.
DROP INDEX IF EXISTS uq_work_requests_one_active;
CREATE UNIQUE INDEX IF NOT EXISTS uq_work_requests_one_live ON work_requests (customer_id)
    WHERE kind = 'LIVE' AND status IN ('OPEN', 'HELD');
CREATE UNIQUE INDEX IF NOT EXISTS uq_work_requests_one_asked ON work_requests (customer_id, assigned_worker_id)
    WHERE kind = 'DIRECT' AND status = 'REQUESTED';
CREATE INDEX IF NOT EXISTS idx_work_requests_waiting ON work_requests (status) WHERE status IN ('REQUESTED', 'AWAITING_PAYMENT');
CREATE INDEX IF NOT EXISTS idx_work_requests_job ON work_requests (job_post_id) WHERE job_post_id IS NOT NULL;

ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS job_address TEXT;
CREATE INDEX IF NOT EXISTS idx_job_posts_customer ON job_posts (customer_id, id DESC);

-- The app writes the text in the user's language from type and title. link_id is a booking or a job post.
ALTER TABLE notifications ALTER COLUMN body DROP NOT NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_notifications_user_latest ON notifications (user_id, id DESC);
