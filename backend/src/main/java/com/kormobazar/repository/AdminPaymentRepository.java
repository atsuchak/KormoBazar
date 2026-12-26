package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.PaymentDetails;
import com.kormobazar.dto.AdminDtos.PaymentRow;
import com.kormobazar.dto.AdminDtos.PaymentTotals;
import com.kormobazar.dto.AdminDtos.PayoutRow;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Consumer;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Payments and payouts as admins see them. */
@Repository
public class AdminPaymentRepository {

    /** The only sort columns, so nothing from a request ends up in the SQL. */
    private static final Map<String, String> SORT = Map.of("date", "t.date", "amount", "t.amount");

    private static final String PAYMENTS = """
            SELECT p.*, COALESCE(p.paid_at, p.created_at) AS date, u.full_name AS user_name
            FROM advance_payments p JOIN users u ON u.id = p.payer_id""";

    private static final String PAYOUTS = """
            SELECT o.id, o.payment_id, p.request_id, p.rental_id, o.user_id, u.full_name AS user_name, o.user_id = p.payer_id AS refund,
                   CASE WHEN o.sent_at IS NULL THEN 'WAITING_FOR_BKASH' ELSE 'RECORDED' END AS status, o.amount,
                   LEFT(o.bkash_number, 2) || '******' || RIGHT(o.bkash_number, 3) AS bkash_number,
                   o.created_at AS date, o.sent_at
            FROM payouts o JOIN advance_payments p ON p.id = o.payment_id JOIN users u ON u.id = o.user_id""";

    /** Only this can be sent back, since payouts are in taka. */
    private static final String REFUNDABLE = "COALESCE(gateway_amount > 0 AND gateway_currency = 'BDT', FALSE)";

    private static final RowMapper<PaymentRow> PAYMENT = (rs, rowNum) -> payment(rs);
    private static final RowMapper<PayoutRow> PAYOUT = (rs, rowNum) -> new PayoutRow(
            rs.getLong("id"),
            rs.getLong("payment_id"),
            rs.getObject("request_id", Long.class),
            rs.getObject("rental_id", Long.class),
            AdminBookingRepository.person(rs, "user_id", "user_name"),
            rs.getBoolean("refund"),
            rs.getString("status"),
            rs.getBigDecimal("amount"),
            rs.getString("bkash_number"),
            rs.getObject("date", OffsetDateTime.class),
            rs.getObject("sent_at", OffsetDateTime.class));

    private final JdbcTemplate jdbcTemplate;

    public AdminPaymentRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** @param linkId the work request, or a rental with a minus. @param refundable null when the amount that arrived is not known or not in taka */
    public record InReview(Long payerId, Long linkId, String status, BigDecimal amount, BigDecimal refundable) {}

    /** Null filters are left out, an unknown sort column means the newest first. */
    public Page<PaymentRow> findPayments(
            String query, String status, LocalDate from, LocalDate to, String sort, boolean ascending, int limit, int offset) {
        return find(PAYMENTS, PAYMENT, query, status, from, to, sort, ascending, limit, offset);
    }

    public Page<PayoutRow> findPayouts(
            String query, String status, LocalDate from, LocalDate to, String sort, boolean ascending, int limit, int offset) {
        return find(PAYOUTS, PAYOUT, query, status, from, to, sort, ascending, limit, offset);
    }

    public Optional<PaymentDetails> findPayment(Long id) {
        return jdbcTemplate.query("SELECT t.*, " + REFUNDABLE + " AS refundable FROM (" + PAYMENTS + ") t WHERE t.id = ?",
                (rs, rowNum) -> new PaymentDetails(
                        payment(rs),
                        rs.getString("currency"),
                        rs.getString("tran_id"),
                        rs.getObject("created_at", OffsetDateTime.class),
                        rs.getString("val_id"),
                        rs.getString("bank_tran_id"),
                        rs.getString("method"),
                        rs.getString("gateway_currency"),
                        rs.getObject("gateway_risky", Boolean.class),
                        rs.getBoolean("refundable"),
                        jdbcTemplate.query("SELECT t.* FROM (" + PAYOUTS + ") t WHERE t.payment_id = ? ORDER BY t.id", PAYOUT, id)),
                id).stream().findFirst();
    }

    /** One of the ids is null, here and in {@link #findPayoutsOf}. */
    public List<PaymentRow> findPaymentsOf(Long requestId, Long rentalId) {
        return jdbcTemplate.query("SELECT t.* FROM (" + PAYMENTS + ") t WHERE t.request_id = ? OR t.rental_id = ? ORDER BY t.id",
                PAYMENT, requestId, rentalId);
    }

    public List<PayoutRow> findPayoutsOf(Long requestId, Long rentalId) {
        return jdbcTemplate.query("SELECT t.* FROM (" + PAYOUTS + ") t WHERE t.request_id = ? OR t.rental_id = ? ORDER BY t.id",
                PAYOUT, requestId, rentalId);
    }

    /** @param from first and @param to last day in Bangladesh */
    public PaymentTotals findTotals(LocalDate from, LocalDate to) {
        return findTotals(startOf(from), startOf(to == null ? null : to.plusDays(1)));
    }

    /**
     * Follows the money that arrived in the period, so the parts always add up to what was received. An advance or
     * a deposit is held as long as the work or rental is confirmed and nothing of it was shared out.
     *
     * @param to not included
     */
    public PaymentTotals findTotals(OffsetDateTime from, OffsetDateTime to) {
        return jdbcTemplate.queryForObject("""
                WITH arrived AS (
                    SELECT p.payer_id, COALESCE(p.gateway_amount, p.amount) AS amount,
                           p.status = 'PAID' AND (r.status = 'CONFIRMED' OR t.status IN %s) AS open,
                           COALESCE(o.refunded, 0) AS refunded, COALESCE(o.to_workers, 0) AS to_workers
                    FROM advance_payments p
                    LEFT JOIN work_requests r ON r.id = p.request_id
                    LEFT JOIN machine_rentals t ON t.id = p.rental_id
                    LEFT JOIN LATERAL (
                        SELECT SUM(x.amount) FILTER (WHERE x.user_id = p.payer_id) AS refunded,
                               SUM(x.amount) FILTER (WHERE x.user_id <> p.payer_id) AS to_workers
                        FROM payouts x WHERE x.payment_id = p.id) o ON TRUE
                    WHERE p.status IN ('PAID', 'REFUNDED')
                      AND (?::timestamptz IS NULL OR p.paid_at >= ?::timestamptz)
                      AND (?::timestamptz IS NULL OR p.paid_at < ?::timestamptz)
                ), sums AS (
                    SELECT COALESCE(SUM(amount), 0) AS received, COALESCE(SUM(refunded), 0) AS refunded,
                           COALESCE(SUM(to_workers), 0) AS to_workers,
                           COALESCE(SUM(amount - refunded - to_workers) FILTER (WHERE open), 0) AS held
                    FROM arrived
                )
                SELECT *, received - refunded - to_workers - held AS kept FROM sums
                """.formatted(RentalRepository.ACTIVE),
                (rs, rowNum) -> new PaymentTotals(
                        rs.getBigDecimal("received"),
                        rs.getBigDecimal("refunded"),
                        rs.getBigDecimal("to_workers"),
                        rs.getBigDecimal("held"),
                        rs.getBigDecimal("kept")),
                from, from, to, to);
    }

    public int countInReview() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM advance_payments WHERE status = 'NEEDS_REVIEW'", Integer.class);
    }

    /** Locked, so the second of two decisions sees the first one. */
    public Optional<InReview> lock(Long id) {
        return jdbcTemplate.query("""
                SELECT payer_id, COALESCE(request_id, -rental_id) AS link_id, status, amount, CASE WHEN %s THEN gateway_amount END AS refundable
                FROM advance_payments WHERE id = ? FOR UPDATE
                """.formatted(REFUNDABLE),
                (rs, rowNum) -> new InReview(
                        rs.getLong("payer_id"),
                        rs.getLong("link_id"),
                        rs.getString("status"),
                        rs.getBigDecimal("amount"),
                        rs.getBigDecimal("refundable")),
                id).stream().findFirst();
    }

    public void setStatus(Long id, String status) {
        jdbcTemplate.update("UPDATE advance_payments SET status = ? WHERE id = ?", status, id);
    }

    /** Every payment that fits, one after the other. */
    public void forEachPayment(String query, String status, LocalDate from, LocalDate to, Consumer<PaymentRow> each) {
        AdminRepository.stream(jdbcTemplate, "SELECT t.* " + matching(PAYMENTS) + " ORDER BY t.id",
                rs -> each.accept(PAYMENT.mapRow(rs, 0)), filters(query, status, from, to));
    }

    public void forEachPayout(String query, String status, LocalDate from, LocalDate to, Consumer<PayoutRow> each) {
        AdminRepository.stream(jdbcTemplate, "SELECT t.* " + matching(PAYOUTS) + " ORDER BY t.id",
                rs -> each.accept(PAYOUT.mapRow(rs, 0)), filters(query, status, from, to));
    }

    private static OffsetDateTime startOf(LocalDate day) {
        return day == null ? null : day.atStartOfDay(ZoneId.of("Asia/Dhaka")).toOffsetDateTime();
    }

    /** Takes {@link #filters}. */
    private static String matching(String rows) {
        return """
                FROM (%s) t
                WHERE (COALESCE(t.request_id, t.rental_id)::text = ? OR t.user_name ILIKE ?)
                  AND (?::text IS NULL OR t.status = ?)
                  AND (?::date IS NULL OR t.date >= ?::date::timestamp AT TIME ZONE 'Asia/Dhaka')
                  AND (?::date IS NULL OR t.date < (?::date + 1)::timestamp AT TIME ZONE 'Asia/Dhaka')
                """.formatted(rows);
    }

    /** @param query the id of a booking or rental, or a part of the user's name */
    private static Object[] filters(String query, String status, LocalDate from, LocalDate to) {
        return new Object[] {query.trim(), AdminRepository.like(query), status, status, from, from, to, to};
    }

    private <T> Page<T> find(
            String rows, RowMapper<T> mapper, String query, String status, LocalDate from, LocalDate to, String sort,
            boolean ascending, int limit, int offset) {
        long[] total = {0};
        List<T> items = jdbcTemplate.query("""
                SELECT t.*, COUNT(*) OVER () AS total %s
                ORDER BY %s %s, t.id DESC LIMIT ? OFFSET ?
                """.formatted(matching(rows), SORT.getOrDefault(sort, "t.date"), ascending ? "ASC" : "DESC"),
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return mapper.mapRow(rs, rowNum);
                },
                AdminRepository.paged(filters(query, status, from, to), limit, offset));
        return new Page<>(items, total[0], limit);
    }

    private static PaymentRow payment(ResultSet rs) throws SQLException {
        return new PaymentRow(
                rs.getLong("id"),
                rs.getObject("request_id", Long.class),
                rs.getObject("rental_id", Long.class),
                AdminBookingRepository.person(rs, "payer_id", "user_name"),
                rs.getString("status"),
                rs.getBigDecimal("amount"),
                rs.getBigDecimal("gateway_amount"),
                rs.getObject("date", OffsetDateTime.class));
    }
}
