package com.kormobazar.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Shares of advance payments and deposits that go to one of the two sides. */
@Repository
public class PayoutRepository {

    private static final RowMapper<Payout> PAYOUT = (rs, rowNum) -> new Payout(
            rs.getLong("link_id"), rs.getBigDecimal("amount"), rs.getBoolean("sent"));

    private final JdbcTemplate jdbcTemplate;

    public PayoutRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** @param linkId the work request, or a rental with a minus. @param sent false while the user has no bKash number */
    public record Payout(Long linkId, BigDecimal amount, boolean sent) {}

    /** Empty when this user already got a share of the payment. */
    public Optional<Payout> create(Long paymentId, Long userId, BigDecimal amount) {
        return jdbcTemplate.query("""
                INSERT INTO payouts (payment_id, user_id, amount, bkash_number, sent_at)
                SELECT a.id, u.id, ?, u.bkash_number, CASE WHEN u.bkash_number IS NOT NULL THEN NOW() END
                FROM advance_payments a CROSS JOIN users u
                WHERE a.id = ? AND u.id = ?
                ON CONFLICT DO NOTHING
                RETURNING (SELECT COALESCE(p.request_id, -p.rental_id) FROM advance_payments p WHERE p.id = payment_id) AS link_id,
                          amount, sent_at IS NOT NULL AS sent
                """, PAYOUT, amount, paymentId, userId).stream().findFirst();
    }

    /** Sends everything that waited for a bKash number. */
    public List<Payout> sendWaiting(Long userId, String bkashNumber) {
        return jdbcTemplate.query("""
                UPDATE payouts o SET bkash_number = ?, sent_at = NOW()
                FROM advance_payments a
                WHERE a.id = o.payment_id AND o.user_id = ? AND o.sent_at IS NULL
                RETURNING COALESCE(a.request_id, -a.rental_id) AS link_id, o.amount, TRUE AS sent
                """, PAYOUT, bkashNumber, userId);
    }
}
