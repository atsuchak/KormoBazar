package com.kormobazar.repository;

import com.kormobazar.config.RentalProperties;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.BlockCause;
import com.kormobazar.dto.CaseDtos.OwnerAppealDetails;
import com.kormobazar.dto.CaseDtos.OwnerAppealRow;
import com.kormobazar.dto.MachineDtos.BlockAppeal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Appeals of owners who may no longer rent out machines. */
@Repository
public class OwnerAppealRepository {

    /** Parameters: owner, how many cancellations are allowed. The one that was too many, nothing while the owner is not blocked. */
    private static final String BLOCK =
            "SELECT h.id AS history_id " + MachineRepository.COUNTED.formatted("?") + " ORDER BY h.id LIMIT 1 OFFSET ?";

    private static final String ROW_SQL = """
            SELECT p.*, u.full_name AS user_name, d.full_name AS admin_name
            FROM owner_appeals p
            JOIN users u ON u.id = p.user_id
            LEFT JOIN users d ON d.id = p.decided_by
            """;

    private final JdbcTemplate jdbcTemplate;
    private final int allowed;

    public OwnerAppealRepository(JdbcTemplate jdbcTemplate, RentalProperties rental) {
        this.jdbcTemplate = jdbcTemplate;
        this.allowed = rental.radiusKm() - rental.minRadiusKm();
    }

    /** The appeal against the present block, with a null status before there is one. Empty for an owner who is not blocked. */
    public Optional<BlockAppeal> findMine(Long userId) {
        return jdbcTemplate.query("""
                SELECT p.status, p.decision_reason FROM (%s) b
                LEFT JOIN owner_appeals p ON p.block_history_id = b.history_id AND p.user_id = ?
                """.formatted(BLOCK),
                (rs, rowNum) -> new BlockAppeal(rs.getString("status"), rs.getString("decision_reason")),
                userId, allowed, userId).stream().findFirst();
    }

    /** False when the owner is not blocked or has appealed against this block already. */
    public boolean create(Long userId, String text) {
        return jdbcTemplate.update("""
                INSERT INTO owner_appeals (user_id, block_history_id, statement)
                SELECT ?, b.history_id, ? FROM (%s) b ON CONFLICT DO NOTHING
                """.formatted(BLOCK), userId, text, userId, allowed) == 1;
    }

    /** Open ones first and the oldest of them on top, then the ones that were decided last. */
    public Page<OwnerAppealRow> find(Boolean open, int limit, int offset) {
        long[] total = {0};
        List<OwnerAppealRow> items = jdbcTemplate.query("""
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

    public Optional<OwnerAppealDetails> findDetails(Long id) {
        return jdbcTemplate.query(ROW_SQL + " WHERE p.id = ?",
                (rs, rowNum) -> new OwnerAppealDetails(
                        row(rs), rs.getString("statement"), rs.getString("decision_reason"), rs.getString("admin_name"),
                        WorkerRepository.time(rs, "decided_at"), findCauses(id, rs.getLong("user_id"))),
                id).stream().findFirst();
    }

    /** False when another admin was faster. */
    public boolean close(Long id, boolean accepted, String reason, Long adminId) {
        return jdbcTemplate.update("""
                UPDATE owner_appeals SET status = ?, decision_reason = ?, decided_by = ?, decided_at = NOW()
                WHERE id = ? AND status = 'OPEN'
                """, accepted ? "ACCEPTED" : "REJECTED", reason, adminId, id) == 1;
    }

    public int countOpen() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM owner_appeals WHERE status = 'OPEN'", Integer.class);
    }

    /** What counted when the appeal was decided, or counts now while it is open. Newest first. */
    private List<BlockCause> findCauses(Long id, Long ownerId) {
        return jdbcTemplate.query("""
                SELECT r.id AS rental_id, x.name AS machine_name, r.customer_id, u.full_name AS renter_name, r.start_at,
                       h.cancel_reason, h.cancel_note, h.created_at
                %s
                  AND h.created_at <= COALESCE((SELECT p.decided_at FROM owner_appeals p WHERE p.id = ?), 'infinity')
                  AND h.created_at > COALESCE((SELECT MAX(e.decided_at) FROM owner_appeals e
                                               WHERE e.user_id = x.owner_id AND e.status = 'ACCEPTED' AND e.id < ?), '-infinity')
                ORDER BY h.id DESC
                """.formatted(MachineRepository.GIVEN_UP.replace("WHERE", "JOIN users u ON u.id = r.customer_id WHERE").formatted("?")),
                (rs, rowNum) -> new BlockCause(
                        rs.getLong("rental_id"),
                        rs.getString("machine_name"),
                        AdminBookingRepository.person(rs, "customer_id", "renter_name"),
                        WorkerRepository.time(rs, "start_at"),
                        rs.getString("cancel_reason"),
                        rs.getString("cancel_note"),
                        WorkerRepository.time(rs, "created_at")),
                ownerId, id, id);
    }

    private static OwnerAppealRow row(ResultSet rs) throws SQLException {
        return new OwnerAppealRow(
                rs.getLong("id"),
                AdminBookingRepository.person(rs, "user_id", "user_name"),
                rs.getString("status"),
                WorkerRepository.time(rs, "created_at"));
    }
}
