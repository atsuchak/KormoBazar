-- Runs on every start, so each statement must be safe to repeat.

-- Admins sign in with a code from their email. A new code replaces the old one.
CREATE TABLE IF NOT EXISTS admin_login_codes (
    email VARCHAR(150) PRIMARY KEY,
    code_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
);
