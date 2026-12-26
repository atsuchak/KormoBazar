package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.RecordKind;
import com.kormobazar.dto.AdminDtos.UserDetails;
import com.kormobazar.dto.AdminDtos.UserRecord;
import com.kormobazar.dto.AdminDtos.UserRow;
import com.kormobazar.dto.AdminDtos.UserStatus;
import com.kormobazar.model.UserRole;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.jdbc.core.ArgumentPreparedStatementSetter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Repository;

/** Users as admins see them, suspensions and sign-in codes. */
@Repository
public class AdminRepository {

    private static final int MAX_CODE_ATTEMPTS = 5;

    /** The only sort columns, so nothing from a request ends up in the SQL. */
    private static final Map<String, String> SORT = Map.of(
            "name", "LOWER(t.full_name)", "email", "LOWER(t.email)", "rating", "t.rating", "joined", "t.created_at");

    private static final String STATUS =
            "CASE WHEN NOT u.is_active THEN 'DELETED' WHEN u.suspended_at IS NOT NULL THEN 'SUSPENDED' ELSE 'ACTIVE' END";

    private static final String USER_COLUMNS = """
            u.id, u.full_name, u.username, u.email, u.role, u.phone, u.created_at, %s AS status,
            (SELECT ROUND(AVG(v.rating), 1) FROM reviews v WHERE v.reviewee_id = u.id AND v.hidden_at IS NULL) AS rating""".formatted(STATUS);

    /** Each needs the user id as often as it has question marks. Columns: see {@link UserRecord}. */
    private static final Map<RecordKind, String> RECORDS = Map.of(
            RecordKind.WORK, """
                    SELECT r.id, c.name || ', ' || r.job_area AS title,
                           CASE WHEN r.customer_id = u.id THEN 'CUSTOMER' ELSE 'WORKER' END AS role,
                           o.full_name AS other_name, r.status, r.offer_amount AS amount, r.created_at
                    FROM users u
                    JOIN work_requests r ON u.id IN (r.customer_id, r.assigned_worker_id)
                    JOIN categories c ON c.id = r.category_id
                    LEFT JOIN users o ON o.id = CASE WHEN r.customer_id = u.id THEN r.assigned_worker_id ELSE r.customer_id END
                    WHERE u.id = ?""",
            RecordKind.JOBS, """
                    SELECT j.id, j.title, NULL AS role, NULL AS other_name,
                           CASE WHEN j.status IN ('OPEN', 'PARTIALLY_FILLED') AND j.start_at <= NOW() THEN 'EXPIRED'
                                ELSE j.status END AS status, j.wage AS amount, j.created_at
                    FROM job_posts j WHERE j.customer_id = ?""",
            RecordKind.GIGS, """
                    SELECT s.id, s.title, NULL AS role, NULL AS other_name, s.availability_status AS status,
                           s.base_price AS amount, s.created_at
                    FROM service_offerings s WHERE s.provider_id = ?""",
            RecordKind.MACHINES, """
                    SELECT m.id, m.name AS title, NULL AS role, NULL AS other_name, m.status,
                           COALESCE(m.daily_rate, m.hourly_rate) AS amount, m.created_at
                    FROM machines m WHERE m.owner_id = ?""",
            RecordKind.RENTALS, """
                    SELECT r.id, m.name AS title, CASE WHEN r.customer_id = u.id THEN 'RENTER' ELSE 'OWNER' END AS role,
                           o.full_name AS other_name, r.status, r.price AS amount, r.created_at
                    FROM users u
                    JOIN machine_rentals r ON r.customer_id = u.id
                                           OR r.machine_id IN (SELECT x.id FROM machines x WHERE x.owner_id = u.id)
                    JOIN machines m ON m.id = r.machine_id
                    JOIN users o ON o.id = CASE WHEN r.customer_id = u.id THEN m.owner_id ELSE r.customer_id END
                    WHERE u.id = ?""",
            RecordKind.PAYMENTS, """
                    SELECT p.id, COALESCE('Advance for booking ' || p.request_id, 'Deposit for rental ' || p.rental_id) AS title, 'PAID_IN' AS role, NULL AS other_name,
                           p.status, p.amount, p.created_at
                    FROM advance_payments p WHERE p.payer_id = ?
                    UNION ALL
                    SELECT o.id, COALESCE('Payout for booking ' || p.request_id, 'Payout for rental ' || p.rental_id), 'PAID_OUT', NULL,
                           CASE WHEN o.sent_at IS NULL THEN 'WAITING_FOR_BKASH' ELSE 'RECORDED' END, o.amount, o.created_at
                    FROM payouts o JOIN advance_payments p ON p.id = o.payment_id WHERE o.user_id = ?""");

    private final JdbcTemplate jdbcTemplate;

    public AdminRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** Finds the text anywhere. The signs that LIKE treats as wildcards stand for themselves. */
    /** The parameters of a list with its limit and offset at the end. */
    static Object[] paged(Object[] filters, int limit, int offset) {
        return Stream.concat(Arrays.stream(filters), Stream.of(limit, offset)).toArray();
    }

    /** Does not load all rows into memory. Works only inside a transaction, the driver ignores the fetch size without one. */
    static void stream(JdbcTemplate jdbcTemplate, String sql, RowCallbackHandler each, Object... params) {
        jdbcTemplate.query(connection -> {
            PreparedStatement statement = connection.prepareStatement(sql);
            statement.setFetchSize(500);
            new ArgumentPreparedStatementSetter(params).setValues(statement);
            return statement;
        }, each);
    }

    static String like(String text) {
        return "%" + (text == null ? "" : text.trim().replaceAll("([\\\\%_])", "\\\\$1")) + "%";
    }

    /** Null filters are left out, an unknown sort column means the newest first. */
    public Page<UserRow> findUsers(
            String query, UserRole role, UserStatus status, String sort, boolean ascending, int limit, int offset) {
        String like = like(query);
        long[] total = {0};
        List<UserRow> items = jdbcTemplate.query("""
                SELECT t.*, COUNT(*) OVER () AS total FROM (SELECT %s FROM users u) t
                WHERE (t.full_name ILIKE ? OR t.username ILIKE ? OR t.email ILIKE ? OR t.phone ILIKE ?)
                  AND (?::text IS NULL OR t.role = ?) AND (?::text IS NULL OR t.status = ?)
                ORDER BY %s %s NULLS LAST, t.id DESC LIMIT ? OFFSET ?
                """.formatted(USER_COLUMNS, SORT.getOrDefault(sort, "t.created_at"), ascending ? "ASC" : "DESC"),
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return user(rs);
                },
                like, like, like, like, role == null ? null : role.name(), role == null ? null : role.name(),
                status == null ? null : status.name(), status == null ? null : status.name(), limit, offset);
        return new Page<>(items, total[0], limit);
    }

    public Optional<UserDetails> findUser(Long userId) {
        return jdbcTemplate.query("""
                SELECT %s, u.address, u.is_email_verified, u.suspended_at, u.suspension_reason,
                       LEFT(u.bkash_number, 2) || '******' || RIGHT(u.bkash_number, 3) AS bkash_number,
                       (SELECT COUNT(*) FROM reviews v WHERE v.reviewee_id = u.id AND v.hidden_at IS NULL) AS reviews,
                       (SELECT ROUND(AVG(v.rating), 1) FROM machine_rental_reviews v WHERE v.reviewee_id = u.id) AS rental_rating,
                       (SELECT COUNT(*) FROM machine_rental_reviews v WHERE v.reviewee_id = u.id) AS rental_reviews,
                       (SELECT COUNT(*) FROM work_requests r
                        WHERE u.id IN (r.customer_id, r.assigned_worker_id) AND r.status = 'COMPLETED') AS completed_work,
                       (SELECT COUNT(*) FROM machine_rentals r JOIN machines m ON m.id = r.machine_id
                        WHERE u.id IN (r.customer_id, m.owner_id) AND r.status = 'COMPLETED') AS completed_rentals,
                       (SELECT COUNT(*) FROM work_request_history h
                        WHERE h.actor_id = u.id AND h.from_status = 'CONFIRMED' AND h.to_status = 'CANCELLED'
                          AND h.cancel_reason IS DISTINCT FROM 'WORKER_NO_SHOW')
                       + (SELECT COUNT(*) FROM machine_rental_history h
                          WHERE h.actor_id = u.id AND h.from_status = 'CONFIRMED' AND h.to_status = 'CANCELLED'
                            AND COALESCE(h.cancel_reason, '') NOT IN ('OWNER_NO_SHOW', 'RENTER_NO_SHOW')) AS cancellations,
                       (SELECT COUNT(*) FROM work_request_history h JOIN work_requests r ON r.id = h.request_id
                        WHERE r.assigned_worker_id = u.id AND h.cancel_reason = 'WORKER_NO_SHOW' AND NOT h.excused)
                       + (SELECT COUNT(*) FROM machine_rental_history h
                          JOIN machine_rentals r ON r.id = h.rental_id JOIN machines m ON m.id = r.machine_id
                          WHERE NOT h.excused AND ((m.owner_id = u.id AND h.cancel_reason = 'OWNER_NO_SHOW')
                             OR (r.customer_id = u.id AND h.cancel_reason = 'RENTER_NO_SHOW'))) AS no_shows
                FROM users u WHERE u.id = ?
                """.formatted(USER_COLUMNS),
                (rs, rowNum) -> new UserDetails(
                        user(rs),
                        rs.getString("phone"),
                        rs.getString("bkash_number"),
                        rs.getString("address"),
                        rs.getBoolean("is_email_verified"),
                        rs.getObject("suspended_at", OffsetDateTime.class),
                        rs.getString("suspension_reason"),
                        rs.getInt("reviews"),
                        rs.getBigDecimal("rental_rating"),
                        rs.getInt("rental_reviews"),
                        rs.getInt("completed_work"),
                        rs.getInt("completed_rentals"),
                        rs.getInt("cancellations"),
                        rs.getInt("no_shows")),
                userId).stream().findFirst();
    }

    /** Newest first. */
    public Page<UserRecord> findRecords(Long userId, RecordKind kind, int limit, int offset) {
        String sql = RECORDS.get(kind);
        long[] total = {0};
        Object[] params = kind == RecordKind.PAYMENTS
                ? new Object[] {userId, userId, limit, offset} : new Object[] {userId, limit, offset};
        List<UserRecord> items = jdbcTemplate.query(
                "SELECT t.*, COUNT(*) OVER () AS total FROM (" + sql + ") t ORDER BY t.created_at DESC, t.id DESC LIMIT ? OFFSET ?",
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return new UserRecord(
                            rs.getLong("id"),
                            rs.getString("title"),
                            rs.getString("role"),
                            rs.getString("other_name"),
                            rs.getString("status"),
                            rs.getBigDecimal("amount"),
                            rs.getObject("created_at", OffsetDateTime.class));
                }, params);
        return new Page<>(items, total[0], limit);
    }

    /** False when the user is already suspended. */
    public boolean suspend(Long userId, String reason) {
        return jdbcTemplate.update("""
                UPDATE users SET suspended_at = NOW(), suspension_reason = ?
                WHERE id = ? AND is_active AND suspended_at IS NULL
                """, reason, userId) == 1;
    }

    /** Returns the reason of the suspension, or empty when there is none. */
    public Optional<String> endSuspension(Long userId) {
        List<String> reasons = jdbcTemplate.queryForList(
                "SELECT suspension_reason FROM users WHERE id = ? AND suspended_at IS NOT NULL FOR UPDATE",
                String.class, userId);
        jdbcTemplate.update("UPDATE users SET suspended_at = NULL, suspension_reason = NULL WHERE id = ?", userId);
        return reasons.stream().findFirst();
    }

    /** Machines go off the market, since an admin does not take part in it. */
    public void makeAdmin(Long userId) {
        jdbcTemplate.update("UPDATE machines SET status = 'INACTIVE' WHERE owner_id = ?", userId);
        jdbcTemplate.update("UPDATE users SET role = 'ADMIN', updated_at = NOW() WHERE id = ?", userId);
    }

    public void saveCode(String email, String codeHash, Instant expiresAt) {
        jdbcTemplate.update("""
                INSERT INTO admin_login_codes (email, code_hash, expires_at) VALUES (?, ?, ?)
                ON CONFLICT (email) DO UPDATE
                SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, attempts = 0
                """, email, codeHash, Timestamp.from(expiresAt));
    }

    /** Counts the attempt and returns the hash to compare with. Empty without a code that is still good. */
    public Optional<String> tryCode(String email) {
        return jdbcTemplate.queryForList("""
                UPDATE admin_login_codes SET attempts = attempts + 1
                WHERE email = ? AND expires_at > NOW() AND attempts < ?
                RETURNING code_hash
                """, String.class, email, MAX_CODE_ATTEMPTS).stream().findFirst();
    }

    public void deleteCode(String email) {
        jdbcTemplate.update("DELETE FROM admin_login_codes WHERE email = ?", email);
    }

    private static UserRow user(ResultSet rs) throws SQLException {
        return new UserRow(
                rs.getLong("id"),
                rs.getString("full_name"),
                rs.getString("username"),
                rs.getString("email"),
                UserRole.valueOf(rs.getString("role")),
                UserStatus.valueOf(rs.getString("status")),
                rs.getBigDecimal("rating"),
                rs.getObject("created_at", OffsetDateTime.class));
    }
}
