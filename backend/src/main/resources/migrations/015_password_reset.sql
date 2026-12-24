-- Runs on every start, so each statement must be safe to repeat.

-- One open link per user. Only the hash is stored, so a leaked database opens no account.
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL
);
