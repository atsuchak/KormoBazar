package com.kormobazar.repository;

import com.kormobazar.dto.ChatResponses.Chat;
import com.kormobazar.dto.ChatResponses.Message;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/**
 * Chat queries. A chat is confirmed work or a confirmed machine rental, seen by its two sides.
 * Both have ids of their own, so the chat of a rental has the rental id with a minus.
 */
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
                WITH chats AS (
                    SELECT r.id AS chat_id, r.id AS request_id, NULL::BIGINT AS rental_id, r.category_id,
                           NULL AS machine_name, r.created_at, r.start_at,
                           CASE WHEN r.customer_id = ? THEN r.assigned_worker_id ELSE r.customer_id END AS other_id
                    FROM work_requests r
                    WHERE r.status = 'CONFIRMED' AND (r.customer_id = ? OR r.assigned_worker_id = ?)
                    UNION ALL
                    SELECT -r.id, NULL, r.id, k.category_id, k.name, r.created_at, r.start_at,
                           CASE WHEN r.customer_id = ? THEN k.owner_id ELSE r.customer_id END
                    FROM machine_rentals r
                    JOIN machines k ON k.id = r.machine_id
                    WHERE r.status IN %s AND (r.customer_id = ? OR k.owner_id = ?)
                )
                SELECT t.chat_id, t.machine_name, t.start_at, c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn,
                       c.icon AS category_icon, u.full_name,
                       m.id AS message_id, m.sender_id = ? AS mine, m.body, m.created_at,
                       (SELECT COUNT(*) FROM chat_messages x
                        WHERE (x.request_id = t.request_id OR x.rental_id = t.rental_id)
                          AND x.sender_id <> ? AND x.read_at IS NULL) AS unread
                FROM chats t
                JOIN categories c ON c.id = t.category_id
                JOIN users u ON u.id = t.other_id
                LEFT JOIN LATERAL (SELECT * FROM chat_messages l
                                   WHERE l.request_id = t.request_id OR l.rental_id = t.rental_id
                                   ORDER BY l.id DESC LIMIT 1) m ON TRUE
                ORDER BY COALESCE(m.created_at, t.created_at) DESC
                LIMIT 100
                """.formatted(RentalRepository.ACTIVE),
                (rs, rowNum) -> new Chat(
                        rs.getLong("chat_id"),
                        WorkerRepository.category(rs),
                        rs.getString("machine_name"),
                        rs.getString("full_name"),
                        rs.getObject("start_at", OffsetDateTime.class),
                        rs.getObject("message_id") == null ? null : MESSAGE.mapRow(rs, rowNum),
                        rs.getInt("unread")
                ),
                userId, userId, userId, userId, userId, userId, userId, userId
        );
    }

    /** Empty when it is not confirmed or the user is not part of it. */
    public Optional<Long> findOtherParticipant(Long chatId, Long userId) {
        String sql = chatId < 0
                ? """
                SELECT CASE WHEN r.customer_id = ? THEN m.owner_id ELSE r.customer_id END
                FROM machine_rentals r JOIN machines m ON m.id = r.machine_id
                WHERE r.id = ? AND r.status IN %s AND (r.customer_id = ? OR m.owner_id = ?)
                """.formatted(RentalRepository.ACTIVE)
                : """
                SELECT CASE WHEN customer_id = ? THEN assigned_worker_id ELSE customer_id END
                FROM work_requests
                WHERE id = ? AND status = 'CONFIRMED' AND (customer_id = ? OR assigned_worker_id = ?)
                """;
        return jdbcTemplate.queryForList(sql, Long.class, userId, Math.abs(chatId), userId, userId).stream().findFirst();
    }

    static String column(Long chatId) {
        return chatId < 0 ? "rental_id" : "request_id";
    }

    /** Newest first, older than {@code beforeId}. */
    public List<Message> findMessages(Long chatId, Long userId, long beforeId, int limit) {
        return jdbcTemplate.query("""
                SELECT id AS message_id, sender_id = ? AS mine, body, created_at
                FROM chat_messages WHERE %s = ? AND id < ?
                ORDER BY id DESC LIMIT ?
                """.formatted(column(chatId)), MESSAGE, userId, Math.abs(chatId), beforeId, limit);
    }

    public int countSentInLastMinute(Long userId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM chat_messages WHERE sender_id = ? AND created_at > NOW() - INTERVAL '1 minute'",
                Integer.class, userId);
    }

    public Message save(Long chatId, Long senderId, String body) {
        return jdbcTemplate.queryForObject("""
                INSERT INTO chat_messages (%s, sender_id, body) VALUES (?, ?, ?)
                RETURNING id AS message_id, TRUE AS mine, body, created_at
                """.formatted(column(chatId)), MESSAGE, Math.abs(chatId), senderId, body);
    }

    public void markRead(Long chatId, Long readerId) {
        jdbcTemplate.update(
                "UPDATE chat_messages SET read_at = NOW() WHERE " + column(chatId)
                        + " = ? AND sender_id <> ? AND read_at IS NULL",
                Math.abs(chatId), readerId);
    }
}
