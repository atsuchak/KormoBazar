package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.AppealRow;
import com.kormobazar.dto.CaseDtos.MyAppeal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Appeals against a no-show. */
@Repository
public class AppealRepository {

    private static final int DAYS = 7;

    /** Every no-show with the side that did not come (user) and the side that said so (other). */
    private static final String NO_SHOWS = """
            SELECT r.id AS request_id, NULL::bigint AS rental_id, h.id AS history_id, r.assigned_worker_id AS user_id,
                   r.customer_id AS other_id, r.job_area AS title, r.start_at, h.created_at AS reported_at
            FROM work_request_history h JOIN work_requests r ON r.id = h.request_id
            WHERE h.cancel_reason = 'WORKER_NO_SHOW'
            UNION ALL
            SELECT NULL, r.id, h.id, CASE h.cancel_reason WHEN 'OWNER_NO_SHOW' THEN m.owner_id ELSE r.customer_id END,
                   CASE h.cancel_reason WHEN 'OWNER_NO_SHOW' THEN r.customer_id ELSE m.owner_id END,
                   m.name, r.start_at, h.created_at
            FROM machine_rental_history h JOIN machine_rentals r ON r.id = h.rental_id JOIN machines m ON m.id = r.machine_id
            WHERE h.cancel_reason IN ('OWNER_NO_SHOW', 'RENTER_NO_SHOW')""";

    private static final String SAME_CASE =
            "(a.request_id = n.request_id OR a.rental_id = n.rental_id)";

    private static final String ROW_SQL = """
            SELECT a.*, n.title, n.start_at, n.reported_at, n.other_id, u.full_name AS user_name, o.full_name AS other_name,
                   d.full_name AS admin_name
            FROM no_show_appeals a
            JOIN (%s) n ON %s
            JOIN users u ON u.id = a.user_id
            LEFT JOIN users o ON o.id = n.other_id
            LEFT JOIN users d ON d.id = a.decided_by
            """.formatted(NO_SHOWS, SAME_CASE);

    private final JdbcTemplate jdbcTemplate;

    public AppealRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** Empty when this user was not marked as a no-show there. One of the ids is null. */
    public Optional<MyAppeal> findMine(Long userId, Long requestId, Long rentalId) {
        return jdbcTemplate.query("""
                SELECT n.title, n.start_at, a.status, a.decision_reason,
                       a.id IS NULL AND n.reported_at > NOW() - make_interval(days => %d) AS can_appeal
                FROM (%s) n LEFT JOIN no_show_appeals a ON %s
                WHERE n.user_id = ? AND (n.request_id = ? OR n.rental_id = ?)
                """.formatted(DAYS, NO_SHOWS, SAME_CASE),
                (rs, rowNum) -> new MyAppeal(
                        rs.getString("title"),
                        WorkerRepository.time(rs, "start_at"),
                        rs.getString("status"),
                        rs.getString("decision_reason"),
                        rs.getBoolean("can_appeal")),
                userId, requestId, rentalId).stream().findFirst();
    }

    /** False when it is too late, there was an appeal already, or this user was not marked there. */
    public boolean create(Long userId, Long requestId, Long rentalId, String text) {
        return jdbcTemplate.update("""
                INSERT INTO no_show_appeals (request_id, rental_id, user_id, statement)
                SELECT n.request_id, n.rental_id, n.user_id, ? FROM (%s) n
                WHERE n.user_id = ? AND (n.request_id = ? OR n.rental_id = ?)
                  AND n.reported_at > NOW() - make_interval(days => %d)
                ON CONFLICT DO NOTHING
                """.formatted(NO_SHOWS, DAYS), text, userId, requestId, rentalId) == 1;
    }

    /** Open ones first and the oldest of them on top, then the ones that were decided last. */
    public Page<AppealRow> find(Boolean open, int limit, int offset) {
        long[] total = {0};
        List<AppealRow> items = jdbcTemplate.query("""
                SELECT t.*, COUNT(*) OVER () AS total FROM (%s) t
                WHERE ?::boolean IS NULL OR (t.status = 'OPEN') = ?
                ORDER BY (t.status = 'OPEN') DESC, t.decided_at DESC, t.id LIMIT ? OFFSET ?
                """.formatted(ROW_SQL),
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return row(rs);
                }, open, open, limit, offset);
        return new Page<>(items, total[0], limit);
    }

    public Optional<AppealRow> find(Long id) {
        return jdbcTemplate.query(ROW_SQL + " WHERE a.id = ?", (rs, rowNum) -> row(rs), id).stream().findFirst();
    }

    /** False when another admin was faster. */
    public boolean close(Long id, boolean accepted, String reason, Long adminId) {
        return jdbcTemplate.update("""
                UPDATE no_show_appeals SET status = ?, decision_reason = ?, decided_by = ?, decided_at = NOW()
                WHERE id = ? AND status = 'OPEN'
                """, accepted ? "ACCEPTED" : "REJECTED", reason, adminId, id) == 1;
    }

    /** The reason of the cancellation stays, or it would count against the side that reported it. */
    public void excuse(AppealRow appeal) {
        jdbcTemplate.update("""
                UPDATE work_request_history SET excused = TRUE WHERE request_id = ? AND cancel_reason = 'WORKER_NO_SHOW'
                """, appeal.requestId());
        jdbcTemplate.update("""
                UPDATE machine_rental_history SET excused = TRUE
                WHERE rental_id = ? AND cancel_reason IN ('OWNER_NO_SHOW', 'RENTER_NO_SHOW')
                """, appeal.rentalId());
    }

    public int countOpen() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM no_show_appeals WHERE status = 'OPEN'", Integer.class);
    }

    private static AppealRow row(ResultSet rs) throws SQLException {
        return new AppealRow(
                rs.getLong("id"),
                rs.getObject("request_id", Long.class),
                rs.getObject("rental_id", Long.class),
                rs.getString("title"),
                AdminBookingRepository.person(rs, "user_id", "user_name"),
                AdminBookingRepository.person(rs, "other_id", "other_name"),
                rs.getString("statement"),
                WorkerRepository.time(rs, "start_at"),
                WorkerRepository.time(rs, "reported_at"),
                rs.getString("status"),
                rs.getString("decision_reason"),
                rs.getString("admin_name"),
                WorkerRepository.time(rs, "decided_at"),
                WorkerRepository.time(rs, "created_at"));
    }
}
