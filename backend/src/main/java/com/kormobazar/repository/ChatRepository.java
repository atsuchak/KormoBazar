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

    /** Latest activity first, without the ones this user deleted until someone writes again. shortcut: shows the latest 100 chats, add paging when users have more. */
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
                          AND x.sender_id <> ? AND x.read_at IS NULL AND x.id > COALESCE(d.up_to_message_id, 0)) AS unread
                FROM chats t
                JOIN categories c ON c.id = t.category_id
                JOIN users u ON u.id = t.other_id
                LEFT JOIN chat_deletions d ON d.user_id = ? AND d.chat_id = t.chat_id
                LEFT JOIN LATERAL (SELECT * FROM chat_messages l
                                   WHERE (l.request_id = t.request_id OR l.rental_id = t.rental_id)
                                     AND l.id > COALESCE(d.up_to_message_id, 0)
                                   ORDER BY l.id DESC LIMIT 1) m ON TRUE
                WHERE d.user_id IS NULL OR m.id IS NOT NULL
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
                userId, userId, userId, userId, userId, userId, userId, userId, userId
        );
    }

    /** @param workerUsername null when the other side has no public worker profile
     *  @param open whether the work or the rental still runs, so that both can write */
    public record Participant(Long otherId, String otherName, String workerUsername, boolean open) {}

    /** The other side. Empty for strangers, and for work that is not confirmed unless messages from before are left. */
    public Optional<Participant> findParticipant(Long chatId, Long userId) {
        String source = chatId < 0
                ? """
                SELECT r.id, r.customer_id, m.owner_id AS provider_id, r.status IN %s AS open
                FROM machine_rentals r JOIN machines m ON m.id = r.machine_id
                """.formatted(RentalRepository.ACTIVE)
                : """
                SELECT id, customer_id, assigned_worker_id AS provider_id, status = 'CONFIRMED' AS open
                FROM work_requests
                """;
        return jdbcTemplate.query("""
                SELECT u.id, u.full_name, c.open,
                       CASE WHEN u.role = 'WORKER' AND u.is_active AND u.suspended_at IS NULL
                                 AND EXISTS (SELECT 1 FROM worker_skills s WHERE s.worker_id = u.id)
                            THEN u.username END AS worker_username
                FROM (%s) c
                JOIN users u ON u.id = CASE WHEN c.customer_id = ? THEN c.provider_id ELSE c.customer_id END
                WHERE c.id = ? AND (c.customer_id = ? OR c.provider_id = ?)
                  AND (c.open OR EXISTS (SELECT 1 FROM chat_messages x WHERE x.%s = c.id))
                """.formatted(source, column(chatId)),
                (rs, rowNum) -> new Participant(rs.getLong("id"), rs.getString("full_name"),
                        rs.getString("worker_username"), rs.getBoolean("open")),
                userId, Math.abs(chatId), userId, userId).stream().findFirst();
    }

    static String column(Long chatId) {
        return chatId < 0 ? "rental_id" : "request_id";
    }

    /** Newest first, older than {@code beforeId}. Leaves out what this user deleted. */
    public List<Message> findMessages(Long chatId, Long userId, long beforeId, int limit) {
        return jdbcTemplate.query("""
                SELECT id AS message_id, sender_id = ? AS mine, body, created_at
                FROM chat_messages WHERE %s = ? AND id < ?
                  AND id > COALESCE((SELECT up_to_message_id FROM chat_deletions WHERE user_id = ? AND chat_id = ?), 0)
                ORDER BY id DESC LIMIT ?
                """.formatted(column(chatId)), MESSAGE, userId, Math.abs(chatId), beforeId, userId, chatId, limit);
    }

    /** Only for this user. The messages stay for the other side and for reports. */
    public void delete(Long chatId, Long userId) {
        jdbcTemplate.update("""
                INSERT INTO chat_deletions (user_id, chat_id, up_to_message_id)
                SELECT ?, ?, COALESCE(MAX(id), 0) FROM chat_messages WHERE %s = ?
                ON CONFLICT (user_id, chat_id) DO UPDATE SET up_to_message_id = EXCLUDED.up_to_message_id
                """.formatted(column(chatId)), userId, chatId, Math.abs(chatId));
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
