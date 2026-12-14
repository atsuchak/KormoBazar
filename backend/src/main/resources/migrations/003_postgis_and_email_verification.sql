CREATE EXTENSION IF NOT EXISTS postgis;

ALTER TABLE users ADD COLUMN IF NOT EXISTS location GEOGRAPHY(Point, 4326);
CREATE INDEX IF NOT EXISTS idx_users_location ON users USING GIST (location);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_verification_user ON email_verification_tokens (user_id);
