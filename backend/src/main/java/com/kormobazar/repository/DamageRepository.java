package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.DamageDetails;
import com.kormobazar.dto.CaseDtos.DamageRow;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Damage that owners report when a machine comes back. The status of the rental itself is in RentalRepository. */
@Repository
public class DamageRepository {

    private static final String ROW_SQL = """
            SELECT d.*, m.name AS machine_name, m.owner_id, r.customer_id,
                   o.full_name AS owner_name, u.full_name AS renter_name, a.full_name AS admin_name
            FROM rental_damage_claims d
            JOIN machine_rentals r ON r.id = d.rental_id
            JOIN machines m ON m.id = r.machine_id
            JOIN users o ON o.id = m.owner_id
            JOIN users u ON u.id = r.customer_id
            LEFT JOIN users a ON a.id = d.decided_by
            """;

    private final JdbcTemplate jdbcTemplate;

    public DamageRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void open(Long rentalId, String text, BigDecimal amount) {
        jdbcTemplate.update("INSERT INTO rental_damage_claims (rental_id, owner_statement, claimed_amount) VALUES (?, ?, ?)",
                rentalId, text, amount);
    }

    /** False when it is decided, this is not the renter, or the renter has answered already. */
    public boolean answer(Long rentalId, Long renterId, String text) {
        return jdbcTemplate.update("""
                UPDATE rental_damage_claims d SET renter_statement = ? FROM machine_rentals r
                WHERE r.id = d.rental_id AND r.id = ? AND r.customer_id = ? AND d.status = 'OPEN' AND d.renter_statement IS NULL
                """, text, rentalId, renterId) == 1;
    }

    /** Open ones first and the oldest of them on top, then the ones that were decided last. */
    public Page<DamageRow> find(Boolean open, int limit, int offset) {
        long[] total = {0};
        List<DamageRow> items = jdbcTemplate.query("""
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

    public Optional<DamageDetails> findDetails(Long id) {
        return jdbcTemplate.query(ROW_SQL + " WHERE d.id = ?",
                (rs, rowNum) -> new DamageDetails(
                        row(rs),
                        rs.getString("owner_statement"),
                        rs.getString("renter_statement"),
                        rs.getString("decision_reason"),
                        rs.getString("admin_name"),
                        WorkerRepository.time(rs, "decided_at")),
                id).stream().findFirst();
    }

    /** False when another admin was faster. @param approved null when the claim is rejected */
    public boolean close(Long id, BigDecimal approved, String reason, Long adminId) {
        return jdbcTemplate.update("""
                UPDATE rental_damage_claims SET status = ?, approved_amount = ?, decision_reason = ?, decided_by = ?, decided_at = NOW()
                WHERE id = ? AND status = 'OPEN'
                """, approved == null ? "REJECTED" : "APPROVED", approved, reason, adminId, id) == 1;
    }

    public int countOpen() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM rental_damage_claims WHERE status = 'OPEN'", Integer.class);
    }

    private static DamageRow row(ResultSet rs) throws SQLException {
        return new DamageRow(
                rs.getLong("id"),
                rs.getLong("rental_id"),
                rs.getString("machine_name"),
                AdminBookingRepository.person(rs, "owner_id", "owner_name"),
                AdminBookingRepository.person(rs, "customer_id", "renter_name"),
                rs.getBigDecimal("claimed_amount"),
                rs.getBigDecimal("approved_amount"),
                rs.getString("status"),
                WorkerRepository.time(rs, "created_at"));
    }
}
