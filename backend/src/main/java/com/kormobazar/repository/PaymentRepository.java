package com.kormobazar.repository;

import com.kormobazar.service.SslCommerzClient.Verified;
import java.math.BigDecimal;
import java.util.Objects;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Advance payments. A row is written before the customer reaches the gateway and is never deleted. */
@Repository
public class PaymentRepository {

    private static final RowMapper<Payment> PAYMENT = (rs, rowNum) -> new Payment(
            rs.getLong("id"), rs.getObject("request_id", Long.class), rs.getObject("rental_id", Long.class), rs.getLong("payer_id"),
            rs.getBigDecimal("amount"), rs.getString("status"));

    private final JdbcTemplate jdbcTemplate;

    public PaymentRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record Payment(Long id, Long requestId, Long rentalId, Long payerId, BigDecimal amount, String status) {}

    /** @param amount taka, as it was when the booking was made */
    public record Payable(String area, BigDecimal amount) {}

    /** Taka of the advance for each side when the customer cancels, as it was when the booking was made. */
    public record Shares(BigDecimal customer, BigDecimal worker) {}

    public Shares findShares(Long requestId) {
        return jdbcTemplate.queryForObject(
                "SELECT advance_customer_share, advance_worker_share FROM work_requests WHERE id = ?",
                (rs, rowNum) -> new Shares(rs.getBigDecimal("advance_customer_share"), rs.getBigDecimal("advance_worker_share")),
                requestId);
    }

    /** A booking this customer can pay for now. */
    public Optional<Payable> findPayable(Long requestId, Long customerId) {
        return jdbcTemplate.query("""
                SELECT job_area, advance_amount FROM work_requests
                WHERE id = ? AND customer_id = ? AND status = 'AWAITING_PAYMENT' AND hold_expires_at > NOW()
                """, (rs, rowNum) -> new Payable(rs.getString("job_area"), rs.getBigDecimal("advance_amount")),
                requestId, customerId).stream().findFirst();
    }

    /** A rental whose deposit this customer can pay now. */
    public Optional<Payable> findPayableRental(Long rentalId, Long customerId, BigDecimal deposit) {
        return jdbcTemplate.query("""
                SELECT m.address FROM machine_rentals r JOIN machines m ON m.id = r.machine_id
                WHERE r.id = ? AND r.customer_id = ? AND r.status = 'AWAITING_PAYMENT' AND r.pay_by > NOW()
                """, (rs, rowNum) -> new Payable(
                        // The gateway wants a city, and some addresses are too short to tell the area.
                        Objects.requireNonNullElse(MarketplaceRepository.area(rs.getString("address")), "Bangladesh"), deposit),
                rentalId, customerId).stream().findFirst();
    }

    /** One of the ids is null, here and in {@link #create}. */
    public int countFor(Long requestId, Long rentalId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM advance_payments WHERE request_id = ? OR rental_id = ?", Integer.class, requestId, rentalId);
    }

    public void create(Long requestId, Long rentalId, Long payerId, String tranId, BigDecimal amount) {
        jdbcTemplate.update("INSERT INTO advance_payments (request_id, rental_id, payer_id, tran_id, amount) VALUES (?, ?, ?, ?, ?)",
                requestId, rentalId, payerId, tranId, amount);
    }

    /** The work request, or a rental with a minus. */
    public Optional<Long> findLink(String tranId) {
        return jdbcTemplate.queryForList(
                "SELECT COALESCE(request_id, -rental_id) FROM advance_payments WHERE tran_id = ?", Long.class, tranId).stream().findFirst();
    }

    /** Locked, so the browser and the server callback of one payment run one after the other. */
    public Optional<Payment> lock(String tranId) {
        return jdbcTemplate.query("""
                SELECT * FROM advance_payments WHERE tran_id = ? FOR UPDATE
                """, PAYMENT, tranId).stream().findFirst();
    }

    /** The payment that confirmed this booking. */
    public Optional<Payment> findPaid(Long requestId) {
        return jdbcTemplate.query("""
                SELECT * FROM advance_payments WHERE request_id = ? AND status = 'PAID'
                """, PAYMENT, requestId).stream().findFirst();
    }

    /**
     * The advance of several days counts for the last one that is still to be done. Gives it to that day,
     * or returns false when this is a single day or no other is left. Lock the group first.
     */
    public boolean moveToLastDay(Long requestId) {
        return jdbcTemplate.update("""
                UPDATE advance_payments a SET request_id = last.id
                FROM (SELECT o.id FROM work_requests o JOIN work_requests r ON r.group_id = o.group_id
                      WHERE r.id = ? AND o.status = 'CONFIRMED'
                      ORDER BY o.start_at DESC LIMIT 1) last
                WHERE a.request_id = ? AND a.status = 'PAID'
                """, requestId, requestId) > 0;
    }

    public Optional<Payment> findPaidDeposit(Long rentalId) {
        return jdbcTemplate.query("SELECT * FROM advance_payments WHERE rental_id = ? AND status = 'PAID'", PAYMENT, rentalId)
                .stream().findFirst();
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
