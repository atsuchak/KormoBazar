-- Runs on every start, so each statement must be safe to repeat.

-- Visitors of the landing page who want a call. An admin calls them and writes down what came out of it.
CREATE TABLE IF NOT EXISTS contact_requests (
    id BIGSERIAL PRIMARY KEY,
    phone VARCHAR(20) NOT NULL,
    question VARCHAR(500),
    called_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    called_at TIMESTAMPTZ,
    note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contact_requests_open ON contact_requests (id) WHERE called_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_contact_requests_created ON contact_requests (created_at);
