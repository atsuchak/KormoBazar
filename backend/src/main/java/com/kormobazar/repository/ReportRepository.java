package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.CreateReport;
import com.kormobazar.dto.CaseDtos.ReportDetails;
import com.kormobazar.dto.CaseDtos.ReportReason;
import com.kormobazar.dto.CaseDtos.ReportRow;
import com.kormobazar.dto.CaseDtos.ReportTarget;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Complaints of users, each with a copy of the content it is about. */
@Repository
public class ReportRepository {

    private static final int CHAT_MESSAGES = 200;

    /**
     * Who is reported and the copy, only for what the reporter can see in the app. Takes the reporter and the target.
     * A chat and a machine are checked before, see ReportService.
     */
    private static final Map<ReportTarget, String> TARGETS = Map.of(
            ReportTarget.USER, """
                    SELECT u.id, jsonb_build_object('name', u.full_name, 'username', u.username, 'about', wp.bio,
                                                    'photo', u.profile_image_url) AS copy
                    FROM (SELECT ?::bigint AS id) me JOIN users u ON u.id = ?
                    JOIN worker_profiles wp ON wp.user_id = u.id
                    WHERE u.is_active AND u.suspended_at IS NULL AND u.role = 'WORKER'""",
            ReportTarget.REVIEW, """
                    SELECT v.reviewer_id, jsonb_build_object('rating', v.rating, 'text', v.comment, 'about', u.full_name)
                    FROM (SELECT ?::bigint AS id) me JOIN reviews v ON v.id = ?
                    JOIN users u ON u.id = v.reviewee_id
                    WHERE v.hidden_at IS NULL AND u.is_active AND u.suspended_at IS NULL AND u.role = 'WORKER'""",
            ReportTarget.GIG, """
                    SELECT u.id, jsonb_build_object('title', s.title, 'text', s.description, 'price', s.base_price,
                                                    'unit', s.price_unit, 'category', c.name)
                    FROM (SELECT ?::bigint AS id) me JOIN service_offerings s ON s.id = ?
                    JOIN users u ON u.id = s.provider_id JOIN categories c ON c.id = s.category_id
                    WHERE s.availability_status = 'AVAILABLE' AND s.hidden_at IS NULL AND c.is_active
                      AND u.is_active AND u.suspended_at IS NULL""",
            ReportTarget.JOB_POST, """
                    SELECT j.customer_id, jsonb_build_object('title', j.title, 'text', j.description, 'price', j.wage,
                                                             'category', c.name, 'area', j.job_area, 'startAt', j.start_at)
                    FROM (SELECT ?::bigint AS id) me JOIN users w ON w.id = me.id AND w.role = 'WORKER'
                    JOIN job_posts j ON j.id = ? JOIN categories c ON c.id = j.category_id
                    WHERE j.status IN ('OPEN', 'PARTIALLY_FILLED') AND j.start_at > NOW() AND j.hidden_at IS NULL
                      AND EXISTS (SELECT 1 FROM job_applications a WHERE a.job_post_id = j.id AND a.worker_id = me.id)""",
            ReportTarget.MACHINE, """
                    SELECT m.owner_id, jsonb_build_object('title', m.name, 'text', m.description, 'category', c.name,
                        'price', COALESCE(m.daily_rate, m.hourly_rate),
                        'unit', CASE WHEN m.daily_rate IS NULL THEN 'HOURLY' ELSE 'DAILY' END,
                        'photos', (SELECT jsonb_agg(p.id ORDER BY p.position) FROM machine_photos p WHERE p.machine_id = m.id))
                    FROM (SELECT ?::bigint AS id) me JOIN machines m ON m.id = ? JOIN categories c ON c.id = m.category_id""");

    private static final String ROW_SQL = """
            SELECT r.*, d.full_name AS reported_name, p.full_name AS reporter_name, a.full_name AS admin_name,
                   (SELECT COUNT(*) FROM reports s WHERE s.target_type = r.target_type AND s.target_id = r.target_id
                                                     AND s.status = 'OPEN') AS same_target
            FROM reports r
            LEFT JOIN users d ON d.id = r.reported_id
            LEFT JOIN users p ON p.id = r.reporter_id
            LEFT JOIN users a ON a.id = r.decided_by
            """;

    private final JdbcTemplate jdbcTemplate;

    public ReportRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** @param snapshot JSON */
    public record Reported(Long userId, String snapshot) {}

    /** An open or closed case and what it is about. */
    public record Case(Long id, ReportTarget target, Long targetId, Long reportedId, String status) {}

    public Optional<Reported> findTarget(Long reporterId, ReportTarget target, Long targetId) {
        return jdbcTemplate.query(TARGETS.get(target), (rs, rowNum) -> new Reported(rs.getLong(1), rs.getString(2)),
                reporterId, targetId).stream().findFirst();
    }

    /** The latest messages of both sides, oldest first. */
    public String copyChat(Long chatId) {
        return jdbcTemplate.queryForObject("""
                SELECT COALESCE(jsonb_agg(jsonb_build_object('senderId', t.sender_id, 'sender', u.full_name,
                                                             'text', t.body, 'at', t.created_at) ORDER BY t.id), '[]')
                FROM (SELECT * FROM chat_messages WHERE %s = ? ORDER BY id DESC LIMIT %d) t
                JOIN users u ON u.id = t.sender_id
                """.formatted(ChatRepository.column(chatId), CHAT_MESSAGES), String.class, Math.abs(chatId));
    }

    public int countInLastDay(Long reporterId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM reports WHERE reporter_id = ? AND created_at > NOW() - INTERVAL '1 day'",
                Integer.class, reporterId);
    }

    /** False when this user already has an open report about it. */
    public boolean create(Long reporterId, CreateReport report, String note, Reported reported) {
        return jdbcTemplate.update("""
                INSERT INTO reports (reporter_id, reported_id, target_type, target_id, reason, note, snapshot)
                VALUES (?, ?, ?, ?, ?, ?, ?::jsonb) ON CONFLICT DO NOTHING
                """, reporterId, reported.userId(), report.target().name(), report.targetId(), report.reason().name(),
                note, reported.snapshot()) == 1;
    }

    /** Open ones first and the oldest of them on top, then the ones that were decided last. Null filters are left out. */
    public Page<ReportRow> find(Boolean open, ReportTarget target, int limit, int offset) {
        long[] total = {0};
        String type = target == null ? null : target.name();
        List<ReportRow> items = jdbcTemplate.query("""
                SELECT t.*, COUNT(*) OVER () AS total FROM (%s) t
                WHERE (?::boolean IS NULL OR (t.status = 'OPEN') = ?) AND (?::text IS NULL OR t.target_type = ?)
                ORDER BY (t.status = 'OPEN') DESC, t.decided_at DESC, t.id LIMIT ? OFFSET ?
                """.formatted(ROW_SQL),
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return row(rs);
                }, open, open, type, type, limit, offset);
        return new Page<>(items, total[0], limit);
    }

    public Optional<ReportDetails> findDetails(Long id, Boolean targetHidden) {
        return jdbcTemplate.query(ROW_SQL + " WHERE r.id = ?",
                (rs, rowNum) -> {
                    ReportRow row = row(rs);
                    return new ReportDetails(
                            row,
                            rs.getString("note"),
                            row.target() == ReportTarget.CHAT ? null : rs.getString("snapshot"),
                            targetHidden,
                            rs.getString("decision_reason"),
                            rs.getString("admin_name"),
                            WorkerRepository.time(rs, "decided_at"),
                            row.reported() == null ? List.of() : findAbout(row.reported().id(), id));
                }, id).stream().findFirst();
    }

    private List<ReportRow> findAbout(Long userId, Long exceptId) {
        return jdbcTemplate.query(ROW_SQL + " WHERE r.reported_id = ? AND r.id <> ? ORDER BY r.id DESC LIMIT 20",
                (rs, rowNum) -> row(rs), userId, exceptId);
    }

    /** Null when the copy was removed together with the account. */
    public String findSnapshot(Long id) {
        return jdbcTemplate.queryForObject("SELECT snapshot::text FROM reports WHERE id = ?", String.class, id);
    }

    public Optional<Case> findCase(Long id) {
        return jdbcTemplate.query("SELECT * FROM reports WHERE id = ?",
                (rs, rowNum) -> new Case(rs.getLong("id"), ReportTarget.valueOf(rs.getString("target_type")),
                        rs.getLong("target_id"), rs.getObject("reported_id", Long.class), rs.getString("status")),
                id).stream().findFirst();
    }

    /**
     * Closes every open report about the same thing and returns who sent them, null for a deleted account.
     * What was copied from an account that is gone by now is removed. Empty when another admin was faster.
     */
    public List<Long> close(Case report, String status, String reason, Long adminId) {
        return jdbcTemplate.query("""
                UPDATE reports r SET status = ?, decision_reason = ?, decided_by = ?, decided_at = NOW(),
                       snapshot = CASE WHEN g.gone THEN NULL ELSE r.snapshot END,
                       note = CASE WHEN g.gone THEN NULL ELSE r.note END
                FROM (SELECT x.id, x.reporter_id IS NULL OR u.is_active IS NOT TRUE AS gone
                      FROM reports x LEFT JOIN users u ON u.id = x.reported_id) g
                WHERE g.id = r.id AND r.target_type = ? AND r.target_id = ? AND r.status = 'OPEN'
                RETURNING r.reporter_id
                """, (rs, rowNum) -> rs.getObject("reporter_id", Long.class),
                status, reason, adminId, report.target().name(), report.targetId());
    }

    public int countOpen() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM reports WHERE status = 'OPEN'", Integer.class);
    }

    private static ReportRow row(ResultSet rs) throws SQLException {
        return new ReportRow(
                rs.getLong("id"),
                ReportTarget.valueOf(rs.getString("target_type")),
                rs.getLong("target_id"),
                ReportReason.valueOf(rs.getString("reason")),
                AdminBookingRepository.person(rs, "reported_id", "reported_name"),
                AdminBookingRepository.person(rs, "reporter_id", "reporter_name"),
                rs.getString("status"),
                rs.getInt("same_target"),
                WorkerRepository.time(rs, "created_at"));
    }
}
