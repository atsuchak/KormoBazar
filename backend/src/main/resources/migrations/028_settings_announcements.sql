-- Runs on every start, so each statement must be safe to repeat.

-- Values an admin has changed. The others come from application.properties.
CREATE TABLE IF NOT EXISTS app_settings (
    name VARCHAR(50) PRIMARY KEY,
    value INTEGER NOT NULL
);

-- The terms a booking was made with, so a new setting does not change it. The defaults are the only terms there were
-- before settings could be changed, and live work has no advance.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS advance_amount INTEGER NOT NULL DEFAULT 500;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS advance_customer_share INTEGER NOT NULL DEFAULT 200;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS advance_worker_share INTEGER NOT NULL DEFAULT 200;

-- Messages to many users. They are sent in batches in the order of the user ids, last_user_id is how far it got.
CREATE TABLE IF NOT EXISTS announcements (
    id BIGSERIAL PRIMARY KEY,
    request_key UUID NOT NULL UNIQUE,
    admin_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    audience VARCHAR(20) NOT NULL CHECK (audience IN ('ALL', 'CUSTOMER', 'WORKER')),
    text_bn VARCHAR(500) NOT NULL,
    text_en VARCHAR(500) NOT NULL,
    push BOOLEAN NOT NULL,
    last_user_id BIGINT NOT NULL DEFAULT 0,
    sent INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_announcements_open ON announcements (id) WHERE finished_at IS NULL;

-- Only announcements have a text of their own for each language. title holds the Bangla one.
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS title_en VARCHAR(500);
CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_announcement ON notifications (user_id, link_id) WHERE type = 'ANNOUNCEMENT';
