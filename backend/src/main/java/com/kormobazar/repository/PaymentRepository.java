package com.kormobazar.repository;

import com.kormobazar.service.SslCommerzClient.Verified;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Advance payments. A row is written before the customer reaches the gateway and is never deleted. */
@Repository
public class PaymentRepository {

    private static final RowMapper<Payment> PAYMENT = (rs, rowNum) -> new Payment(
            rs.getLong("id"), rs.getLong("request_id"), rs.getLong("payer_id"),
            rs.getBigDecimal("amount"), rs.getString("status"));

    private final JdbcTemplate jdbcTemplate;

    public PaymentRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record Payment(Long id, Long requestId, Long payerId, BigDecimal amount, String status) {}

    /** Area of a booking this customer can pay for now. */
    public Optional<String> findPayable(Long requestId, Long customerId) {
        return jdbcTemplate.queryForList("""
                SELECT job_area FROM work_requests
                WHERE id = ? AND customer_id = ? AND status = 'AWAITING_PAYMENT' AND hold_expires_at > NOW()
                """, String.class, requestId, customerId).stream().findFirst();
    }

    public int countFor(Long requestId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM advance_payments WHERE request_id = ?", Integer.class, requestId);
    }

    public void create(Long requestId, Long payerId, String tranId, BigDecimal amount) {
        jdbcTemplate.update("INSERT INTO advance_payments (request_id, payer_id, tran_id, amount) VALUES (?, ?, ?, ?)",
                requestId, payerId, tranId, amount);
    }

    public Optional<Long> findRequest(String tranId) {
        return jdbcTemplate.queryForList(
                "SELECT request_id FROM advance_payments WHERE tran_id = ?", Long.class, tranId).stream().findFirst();
    }

    /** Locked, so the browser and the server callback of one payment run one after the other. */
    public Optional<Payment> lock(String tranId) {
        return jdbcTemplate.query("""
                SELECT id, request_id, payer_id, amount, status FROM advance_payments WHERE tran_id = ? FOR UPDATE
                """, PAYMENT, tranId).stream().findFirst();
    }

    /** The payment that confirmed this booking. */
    public Optional<Payment> findPaid(Long requestId) {
        return jdbcTemplate.query("""
                SELECT id, request_id, payer_id, amount, status FROM advance_payments
                WHERE request_id = ? AND status = 'PAID'
                """, PAYMENT, requestId).stream().findFirst();
    }

    public void finish(String status, Verified verified) {
        jdbcTemplate.update("""
                UPDATE advance_payments SET status = ?, val_id = ?, bank_tran_id = ?, method = ?, paid_at = NOW(),
                       gateway_amount = ?, gateway_currency = ?, gateway_risky = ?
                WHERE tran_id = ?
                """, status, verified.valId(), verified.bankTranId(), verified.method(),
                verified.amount(), verified.currency(), verified.risky(), verified.tranId());
    }

    /** Only a hint for the records. A payment that turns out to be valid later still counts. */
    public void markFailed(String tranId) {
        jdbcTemplate.update(
                "UPDATE advance_payments SET status = 'FAILED' WHERE tran_id = ? AND status = 'INITIATED'", tranId);
    }
}
