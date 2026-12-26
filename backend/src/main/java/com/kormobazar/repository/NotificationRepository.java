package com.kormobazar.repository;

import com.kormobazar.dto.NotificationResponses.Notification;
import com.kormobazar.dto.NotificationResponses.Type;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Stored notifications. */
@Repository
public class NotificationRepository {

    private static final String COLUMNS = "id, type, title, title_en, link_id, is_read, created_at";

    private static final RowMapper<Notification> NOTIFICATION = (rs, rowNum) -> new Notification(
            rs.getLong("id"),
            Type.valueOf(rs.getString("type")),
            rs.getString("title"),
            rs.getString("title_en"),
            rs.getObject("link_id", Long.class),
            rs.getBoolean("is_read"),
            rs.getObject("created_at", OffsetDateTime.class)
    );

    private final JdbcTemplate jdbcTemplate;

    public NotificationRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Notification save(Long userId, Type type, String subject, Long linkId) {
        return jdbcTemplate.queryForObject(
                "INSERT INTO notifications (user_id, type, title, link_id) VALUES (?, ?, ?, ?) RETURNING " + COLUMNS,
                NOTIFICATION, userId, type.name(), subject, linkId);
    }

    /** Rows without a link come from before this feature and have no text in the app. */
    public List<Notification> findLatest(Long userId, int limit) {
        return jdbcTemplate.query("SELECT " + COLUMNS + """
                 FROM notifications WHERE user_id = ? AND link_id IS NOT NULL ORDER BY id DESC LIMIT ?
                """, NOTIFICATION, userId, limit);
    }

    public int countUnread(Long userId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND NOT is_read AND link_id IS NOT NULL",
                Integer.class, userId);
    }

    /** Up to the newest one the user has seen, so one that arrives meanwhile stays unread. */
    public void markRead(Long userId, Long upToId) {
        jdbcTemplate.update(
                "UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND id <= ? AND NOT is_read", userId, upToId);
    }
}
