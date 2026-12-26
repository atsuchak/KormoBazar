package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.DisputeDetails;
import com.kormobazar.dto.CaseDtos.DisputeRow;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Disputes about whether work is done. The lock on the work itself is in WorkRequestRepository. */
@Repository
public class DisputeRepository {

    private static final String ROW_SQL = """
            SELECT d.*, c.name AS category, r.job_area, r.customer_id, r.assigned_worker_id,
                   u.full_name AS customer_name, w.full_name AS worker_name, a.full_name AS admin_name, r.offer_amount,
                   COALESCE(r.completion_submitted_at, r.rejected_submitted_at) AS submitted_at,
                   COALESCE(r.completion_submitted_by, r.rejected_submitted_by) = r.assigned_worker_id AS submitted_by_worker,
                   %s AS submitted_minutes, %s AS submitted_amount,
                   (SELECT p.amount FROM advance_payments p WHERE p.request_id = r.id AND p.status = 'PAID') AS advance_paid
            FROM disputes d
            JOIN work_requests r ON r.id = d.request_id
            JOIN categories c ON c.id = r.category_id
            JOIN users u ON u.id = r.customer_id
            JOIN users w ON w.id = r.assigned_worker_id
            LEFT JOIN users a ON a.id = d.decided_by
            """.formatted(WorkRequestRepository.submitted("minutes"), WorkRequestRepository.submitted("amount"));

    private final JdbcTemplate jdbcTemplate;

    public DisputeRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void open(Long requestId, boolean byWorker, String text) {
        jdbcTemplate.update(
                "INSERT INTO disputes (request_id, opened_by_worker, customer_statement, worker_statement) VALUES (?, ?, ?, ?)",
                requestId, byWorker, byWorker ? null : text, byWorker ? text : null);
    }

    /** False when it is decided, not theirs, or this side has said something already. */
    public boolean addStatement(Long requestId, Long userId, String text) {
        return jdbcTemplate.update("""
                UPDATE disputes d
                SET customer_statement = CASE WHEN r.customer_id = ? THEN ? ELSE customer_statement END,
                    worker_statement = CASE WHEN r.assigned_worker_id = ? THEN ? ELSE worker_statement END
                FROM work_requests r
                WHERE r.id = d.request_id AND r.id = ? AND d.status = 'OPEN'
                  AND ((r.customer_id = ? AND d.customer_statement IS NULL)
                    OR (r.assigned_worker_id = ? AND d.worker_statement IS NULL))
                """, userId, text, userId, text, requestId, userId, userId) == 1;
    }

    /** Open ones first and the oldest of them on top, then the ones that were decided last. */
    public Page<DisputeRow> find(Boolean open, int limit, int offset) {
        long[] total = {0};
        List<DisputeRow> items = jdbcTemplate.query("""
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

    public Optional<DisputeDetails> findDetails(Long id) {
        return jdbcTemplate.query(ROW_SQL + " WHERE d.id = ?",
                (rs, rowNum) -> new DisputeDetails(
                        row(rs),
                        rs.getString("customer_statement"),
                        rs.getString("worker_statement"),
                        rs.getBigDecimal("offer_amount"),
                        rs.getBoolean("submitted_by_worker"),
                        WorkerRepository.time(rs, "submitted_at"),
                        rs.getInt("submitted_minutes"),
                        rs.getBigDecimal("submitted_amount"),
                        rs.getBigDecimal("advance_paid"),
                        rs.getString("decision_reason"),
                        rs.getString("admin_name"),
                        WorkerRepository.time(rs, "decided_at")),
                id).stream().findFirst();
    }

    /** False when another admin was faster. */
    public boolean close(Long id, String status, String reason, Long adminId) {
        return jdbcTemplate.update("""
                UPDATE disputes SET status = ?, decision_reason = ?, decided_by = ?, decided_at = NOW()
                WHERE id = ? AND status = 'OPEN'
                """, status, reason, adminId, id) == 1;
    }

    public int countOpen() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM disputes WHERE status = 'OPEN'", Integer.class);
    }

    private static DisputeRow row(ResultSet rs) throws SQLException {
        return new DisputeRow(
                rs.getLong("id"),
                rs.getLong("request_id"),
                rs.getString("category"),
                rs.getString("job_area"),
                AdminBookingRepository.person(rs, "customer_id", "customer_name"),
                AdminBookingRepository.person(rs, "assigned_worker_id", "worker_name"),
                rs.getBoolean("opened_by_worker"),
                rs.getString("status"),
                WorkerRepository.time(rs, "created_at"));
    }
}
