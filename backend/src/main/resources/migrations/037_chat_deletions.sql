-- Runs on every start, so each statement must be safe to repeat.

-- A user removed a chat from their own side, up to this message. The other side and the admins keep it.
-- chat_id is a work request, or a rental with a minus, so it has no foreign key.
CREATE TABLE IF NOT EXISTS chat_deletions (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    chat_id BIGINT NOT NULL,
    up_to_message_id BIGINT NOT NULL,
    PRIMARY KEY (user_id, chat_id)
);
