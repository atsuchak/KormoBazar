package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.InsightDtos.AnnouncementRow;
import com.kormobazar.dto.InsightDtos.Audience;
import com.kormobazar.dto.InsightDtos.SendAnnouncement;
import com.kormobazar.dto.NotificationResponses.Notification;
import com.kormobazar.dto.NotificationResponses.Type;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Messages of admins to many users, and how far each one got. */
@Repository
public class AnnouncementRepository {

    /** Takes the audience twice. Admins and deleted accounts get nothing, suspended users do. */
    private static final String RECIPIENTS =
            "u.is_active AND u.role IN ('CUSTOMER', 'WORKER') AND (?::text = 'ALL' OR u.role = ?::text)";

    private final JdbcTemplate jdbcTemplate;

    public AnnouncementRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record Open(Long id, Audience audience, String textBn, String textEn, boolean push, long lastUserId) {}

    public record Notice(Long userId, Notification notification) {}

    public int countRecipients(Audience audience) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM users u WHERE " + RECIPIENTS, Integer.class, audience.name(), audience.name());
    }

    /** Empty when this one was saved before. */
    public Optional<Long> create(Long adminId, SendAnnouncement message) {
        return jdbcTemplate.queryForList("""
                INSERT INTO announcements (request_key, admin_id, audience, text_bn, text_en, push) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (request_key) DO NOTHING RETURNING id
                """, Long.class, message.key(), adminId, message.audience().name(), message.textBn().trim(),
                message.textEn().trim(), message.push()).stream().findFirst();
    }

    public Page<AnnouncementRow> find(int limit, int offset) {
        long[] total = {0};
        List<AnnouncementRow> items = jdbcTemplate.query("""
                SELECT a.*, u.full_name, COUNT(*) OVER () AS total FROM announcements a JOIN users u ON u.id = a.admin_id
                ORDER BY a.id DESC LIMIT ? OFFSET ?
                """,
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return new AnnouncementRow(
                            rs.getLong("id"), rs.getString("full_name"), Audience.valueOf(rs.getString("audience")),
                            rs.getString("text_bn"), rs.getString("text_en"), rs.getBoolean("push"), rs.getInt("sent"),
                            rs.getObject("created_at", OffsetDateTime.class), rs.getObject("finished_at", OffsetDateTime.class));
                }, limit, offset);
        return new Page<>(items, total[0], limit);
    }

    /** The oldest one that is not finished. Stays locked until its next batch is saved. */
    public Optional<Open> lockNext() {
        return jdbcTemplate.query("""
                SELECT id, audience, text_bn, text_en, push, last_user_id FROM announcements
                WHERE finished_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
                """,
                (rs, rowNum) -> new Open(
                        rs.getLong("id"), Audience.valueOf(rs.getString("audience")), rs.getString("text_bn"),
                        rs.getString("text_en"), rs.getBoolean("push"), rs.getLong("last_user_id"))).stream().findFirst();
    }

    /** Saves the message for the next users and how far it got, both or neither. Empty when it has reached everybody. */
    public List<Notice> saveBatch(Open open, int size) {
        String audience = open.audience().name();
        Long last = jdbcTemplate.queryForObject(
                "SELECT MAX(id) FROM (SELECT u.id FROM users u WHERE u.id > ? AND " + RECIPIENTS + " ORDER BY u.id LIMIT ?) next",
                Long.class, open.lastUserId(), audience, audience, size);
        if (last == null) {
            jdbcTemplate.update("UPDATE announcements SET finished_at = NOW() WHERE id = ?", open.id());
            return List.of();
        }
        List<Notice> notices = jdbcTemplate.query("""
                INSERT INTO notifications (user_id, type, title, title_en, link_id)
                SELECT u.id, 'ANNOUNCEMENT', ?, ?, ? FROM users u WHERE u.id > ? AND u.id <= ? AND %s
                ON CONFLICT (user_id, link_id) WHERE type = 'ANNOUNCEMENT' DO NOTHING
                RETURNING id, user_id, created_at
                """.formatted(RECIPIENTS),
                (rs, rowNum) -> new Notice(rs.getLong("user_id"), new Notification(
                        rs.getLong("id"), Type.ANNOUNCEMENT, open.textBn(), open.textEn(), open.id(), false,
                        rs.getObject("created_at", OffsetDateTime.class))),
                open.textBn(), open.textEn(), open.id(), open.lastUserId(), last, audience, audience);
        jdbcTemplate.update("UPDATE announcements SET last_user_id = ?, sent = sent + ? WHERE id = ?", last, notices.size(), open.id());
        return notices;
    }
}
