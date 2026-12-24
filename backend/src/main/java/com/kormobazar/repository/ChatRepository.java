package com.kormobazar.repository;

import com.kormobazar.dto.ChatResponses.Chat;
import com.kormobazar.dto.ChatResponses.Message;
import com.kormobazar.dto.WorkerResponses.Category;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Chat queries. A chat is a confirmed work request, seen by its customer and its worker. */
@Repository
public class ChatRepository {

    private static final RowMapper<Message> MESSAGE = (rs, rowNum) -> new Message(
            rs.getLong("message_id"),
            rs.getBoolean("mine"),
            rs.getString("body"),
            rs.getObject("created_at", OffsetDateTime.class)
    );

    private final JdbcTemplate jdbcTemplate;

    public ChatRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** Latest activity first. shortcut: shows the latest 100 chats, add paging when users have more. */
    public List<Chat> findChats(Long userId) {
        return jdbcTemplate.query("""
                SELECT r.id, c.id AS category_id, c.name, c.name_bn, u.full_name,
                       m.id AS message_id, m.sender_id = ? AS mine, m.body, m.created_at,
                       (SELECT COUNT(*) FROM chat_messages x
                        WHERE x.request_id = r.id AND x.sender_id <> ? AND x.read_at IS NULL) AS unread
                FROM work_requests r
                JOIN categories c ON c.id = r.category_id
                JOIN users u ON u.id = CASE WHEN r.customer_id = ? THEN r.assigned_worker_id ELSE r.customer_id END
                LEFT JOIN LATERAL (SELECT * FROM chat_messages l WHERE l.request_id = r.id ORDER BY l.id DESC LIMIT 1) m ON TRUE
                WHERE r.status = 'CONFIRMED' AND (r.customer_id = ? OR r.assigned_worker_id = ?)
                ORDER BY COALESCE(m.created_at, r.created_at) DESC
                LIMIT 100
                """,
                (rs, rowNum) -> new Chat(
                        rs.getLong("id"),
                        new Category(rs.getLong("category_id"), rs.getString("name"), rs.getString("name_bn")),
                        rs.getString("full_name"),
                        rs.getObject("message_id") == null ? null : MESSAGE.mapRow(rs, rowNum),
                        rs.getInt("unread")
                ),
                userId, userId, userId, userId, userId
        );
    }

    /** Empty when the work is not confirmed or the user is not part of it. */
    public Optional<Long> findOtherParticipant(Long chatId, Long userId) {
        return jdbcTemplate.queryForList("""
                SELECT CASE WHEN customer_id = ? THEN assigned_worker_id ELSE customer_id END
                FROM work_requests
                WHERE id = ? AND status = 'CONFIRMED' AND (customer_id = ? OR assigned_worker_id = ?)
                """, Long.class, userId, chatId, userId, userId).stream().findFirst();
    }

    /** Newest first, older than {@code beforeId}. */
    public List<Message> findMessages(Long chatId, Long userId, long beforeId, int limit) {
        return jdbcTemplate.query("""
                SELECT id AS message_id, sender_id = ? AS mine, body, created_at
                FROM chat_messages WHERE request_id = ? AND id < ?
                ORDER BY id DESC LIMIT ?
                """, MESSAGE, userId, chatId, beforeId, limit);
    }

    public int countSentInLastMinute(Long userId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM chat_messages WHERE sender_id = ? AND created_at > NOW() - INTERVAL '1 minute'",
                Integer.class, userId);
    }

    public Message save(Long chatId, Long senderId, String body) {
        return jdbcTemplate.queryForObject("""
                INSERT INTO chat_messages (request_id, sender_id, body) VALUES (?, ?, ?)
                RETURNING id AS message_id, TRUE AS mine, body, created_at
                """, MESSAGE, chatId, senderId, body);
    }

    public void markRead(Long chatId, Long readerId) {
        jdbcTemplate.update(
                "UPDATE chat_messages SET read_at = NOW() WHERE request_id = ? AND sender_id <> ? AND read_at IS NULL",
                chatId, readerId);
    }
}
