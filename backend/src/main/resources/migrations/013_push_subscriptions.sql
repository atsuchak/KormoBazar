-- Browsers that get notifications while the app is closed. The endpoint is the browser's own address.
-- Runs on every start, so each statement must be safe to repeat.
CREATE TABLE IF NOT EXISTS push_subscriptions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh VARCHAR(100) NOT NULL,
    auth VARCHAR(30) NOT NULL,
    lang VARCHAR(2) NOT NULL CHECK (lang IN ('bn', 'en')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions (user_id);
