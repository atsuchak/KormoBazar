package com.kormobazar.repository;

import com.kormobazar.config.RentalProperties;
import com.kormobazar.dto.MachineDtos.Condition;
import com.kormobazar.dto.MachineDtos.Machine;
import com.kormobazar.dto.MachineDtos.Place;
import com.kormobazar.dto.MachineDtos.RentUnit;
import com.kormobazar.dto.MachineDtos.SaveMachine;
import com.kormobazar.dto.WorkerResponses.Category;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Machine listings with their photos. */
@Repository
public class MachineRepository {

    /** Confirmed rentals that an owner cancelled or did not show up for, without excused ones. Put in the owner. */
    static final String GIVEN_UP = """
            FROM machine_rental_history h
            JOIN machine_rentals r ON r.id = h.rental_id
            JOIN machines x ON x.id = r.machine_id
            WHERE x.owner_id = %s
              AND (h.actor_id = x.owner_id AND h.cancel_reason <> 'RENTER_NO_SHOW' OR h.cancel_reason = 'OWNER_NO_SHOW')
              AND h.from_status = 'CONFIRMED' AND h.to_status = 'CANCELLED' AND NOT h.excused
            """;
    /** The ones that make the radius smaller now. An accepted appeal of a blocked owner starts the count again. */
    static final String COUNTED = GIVEN_UP + """
              AND h.created_at > COALESCE((SELECT MAX(e.decided_at) FROM owner_appeals e
                                           WHERE e.user_id = x.owner_id AND e.status = 'ACCEPTED'), '-infinity')
            """;

    /** Parameters: start radius, viewer, viewer. Listings from before rentals can have no price, those are left out. */
    private static final String MACHINE_SQL = """
            SELECT m.id, m.owner_id, m.name, m.condition, m.description, m.operator_fee, m.address, m.hidden_at, m.hidden_reason,
                   COALESCE(m.daily_rate, m.hourly_rate) AS rate,
                   CASE WHEN m.daily_rate IS NULL THEN 'HOURLY' ELSE 'DAILY' END AS rent_unit,
                   c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon,
                   o.full_name AS owner_name, o.suspended_at IS NOT NULL AS owner_suspended,
                   ST_Y(m.location::geometry) AS latitude, ST_X(m.location::geometry) AS longitude,
                   v.location IS NOT NULL AS viewer_has_place,
                   ST_Distance(m.location, v.location) / 1000 AS distance_km,
                   ARRAY(SELECT p.id FROM machine_photos p WHERE p.machine_id = m.id ORDER BY p.position) AS photos,
                   ? - (SELECT COUNT(*) %s) AS radius_km,
                   (SELECT ROUND(AVG(w.rating), 1) FROM machine_rental_reviews w JOIN machine_rentals r ON r.id = w.rental_id
                    WHERE r.machine_id = m.id AND w.reviewer_id = r.customer_id) AS rating,
                   (SELECT COUNT(*) FROM machine_rental_reviews w JOIN machine_rentals r ON r.id = w.rental_id
                    WHERE r.machine_id = m.id AND w.reviewer_id = r.customer_id) AS ratings,
                   m.owner_id IS NOT DISTINCT FROM CAST(? AS BIGINT) AS mine
            FROM machines m
            JOIN categories c ON c.id = m.category_id
            JOIN users o ON o.id = m.owner_id
            LEFT JOIN users v ON v.id = CAST(? AS BIGINT)
            WHERE m.status <> 'INACTIVE' AND o.is_active AND COALESCE(m.daily_rate, m.hourly_rate) IS NOT NULL
            """.formatted(COUNTED.formatted("m.owner_id"));

    private final JdbcTemplate jdbcTemplate;
    private final RentalProperties rental;

    public MachineRepository(JdbcTemplate jdbcTemplate, RentalProperties rental) {
        this.jdbcTemplate = jdbcTemplate;
        this.rental = rental;
    }

    /** Machines of others, nearest first. Someone without a saved place sees the newest from everywhere. */
    public List<Machine> search(Long viewerId, String query, Long categoryId, int limit, int offset) {
        String like = "%" + query.toLowerCase() + "%";
        return jdbcTemplate.query("""
                SELECT * FROM (%s) t
                WHERE NOT t.mine AND NOT t.owner_suspended AND t.hidden_at IS NULL AND t.radius_km >= ?
                  AND (NOT t.viewer_has_place OR t.distance_km <= t.radius_km)
                  AND (CAST(? AS BIGINT) IS NULL OR t.category_id = ?)
                  AND LOWER(CONCAT_WS(' ', t.name, t.category_name, t.category_name_bn, t.description,
                                           REGEXP_REPLACE(t.address, '^[^,]*,?', ''))) LIKE ?
                ORDER BY t.distance_km NULLS LAST, t.id DESC
                LIMIT ? OFFSET ?
                """.formatted(MACHINE_SQL), MachineRepository::machine,
                rental.radiusKm(), viewerId, viewerId, rental.minRadiusKm(), categoryId, categoryId, like, limit, offset);
    }

    /** Empty when it was removed. Others also do not see it when it is hidden, or its owner is suspended or may no longer rent out. */
    public Optional<Machine> find(Long viewerId, Long machineId) {
        return jdbcTemplate.query(
                "SELECT * FROM (" + MACHINE_SQL + ") t WHERE t.id = ?"
                        + " AND (t.mine OR (t.radius_km >= ? AND NOT t.owner_suspended AND t.hidden_at IS NULL))",
                MachineRepository::machine,
                rental.radiusKm(), viewerId, viewerId, machineId, rental.minRadiusKm()).stream().findFirst();
    }

    public List<Machine> findOwn(Long ownerId) {
        return jdbcTemplate.query("SELECT * FROM (" + MACHINE_SQL + ") t WHERE t.mine ORDER BY t.id DESC",
                MachineRepository::machine, rental.radiusKm(), ownerId, ownerId);
    }

    /** The radius shrinks by 1 km with every confirmed rental that the owner cancelled or did not show up for. */
    public int radiusKm(Long ownerId) {
        return rental.radiusKm()
                - jdbcTemplate.queryForObject("SELECT COUNT(*) " + COUNTED.formatted("?"), Integer.class, ownerId);
    }

    public List<Category> findCategories() {
        return jdbcTemplate.query("""
                SELECT id AS category_id, name AS category_name, name_bn AS category_name_bn, icon AS category_icon FROM categories
                WHERE domain = 'MACHINERY' AND is_active ORDER BY id
                """, (rs, rowNum) -> WorkerRepository.category(rs));
    }

    /** Empty for an unknown category. */
    public Optional<Long> create(Long ownerId, SaveMachine machine) {
        return jdbcTemplate.queryForList("""
                INSERT INTO machines (owner_id, category_id, name, condition, description, daily_rate, hourly_rate,
                                      operator_fee, address, location)
                SELECT ?, id, ?, ?, ?, ?, ?, ?, ?, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography
                FROM categories WHERE id = ? AND domain = 'MACHINERY' AND is_active
                RETURNING id
                """, Long.class,
                ownerId, machine.name().trim(), machine.condition().name(), description(machine),
                rate(machine, RentUnit.DAILY), rate(machine, RentUnit.HOURLY), machine.operatorFee(),
                machine.address().trim(), machine.longitude(), machine.latitude(), machine.categoryId()
        ).stream().findFirst();
    }

    /** False for an unknown category. A machine keeps the category it has, even when that is no longer offered. */
    public boolean update(Long machineId, SaveMachine machine) {
        return jdbcTemplate.update("""
                UPDATE machines m SET category_id = c.id, name = ?, condition = ?, description = ?, daily_rate = ?,
                       hourly_rate = ?, weekly_rate = NULL, operator_fee = ?, address = ?,
                       location = ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography
                FROM categories c
                WHERE m.id = ? AND c.id = ? AND c.domain = 'MACHINERY' AND (c.is_active OR c.id = m.category_id)
                """,
                machine.name().trim(), machine.condition().name(), description(machine),
                rate(machine, RentUnit.DAILY), rate(machine, RentUnit.HOURLY), machine.operatorFee(),
                machine.address().trim(), machine.longitude(), machine.latitude(), machineId, machine.categoryId()) == 1;
    }

    /** Requests, answers and changes of one machine wait for each other. */
    public void lock(Long machineId) {
        jdbcTemplate.queryForList("SELECT id FROM machines WHERE id = ? FOR UPDATE", machineId);
    }

    /** Rentals keep pointing at their machine, so it only disappears from the lists then. */
    public void remove(Long machineId) {
        int deleted = jdbcTemplate.update("""
                DELETE FROM machines m WHERE m.id = ?
                  AND NOT EXISTS (SELECT 1 FROM machine_rentals r WHERE r.machine_id = m.id)
                  AND NOT EXISTS (SELECT 1 FROM booking_items b WHERE b.machine_id = m.id)
                """, machineId);
        if (deleted == 0) {
            jdbcTemplate.update("UPDATE machines SET status = 'INACTIVE' WHERE id = ?", machineId);
        }
    }

    public UUID addPhoto(Long machineId, byte[] jpeg) {
        return jdbcTemplate.queryForObject("""
                INSERT INTO machine_photos (machine_id, position, data) VALUES (?, 0, ?) RETURNING id
                """, UUID.class, machineId, jpeg);
    }

    public Long findOwnerId(Long machineId) {
        return jdbcTemplate.queryForObject("SELECT owner_id FROM machines WHERE id = ?", Long.class, machineId);
    }

    /** Puts the photos in this order and deletes the others. False when one of them is not a photo of this machine. */
    public boolean arrangePhotos(Long machineId, List<UUID> photos) {
        jdbcTemplate.update("UPDATE machine_photos SET position = -1 WHERE machine_id = ?", machineId);
        for (int i = 0; i < photos.size(); i++) {
            if (jdbcTemplate.update("UPDATE machine_photos SET position = ? WHERE id = ? AND machine_id = ?",
                    i, photos.get(i), machineId) == 0) {
                return false;
            }
        }
        jdbcTemplate.update("DELETE FROM machine_photos WHERE machine_id = ? AND position = -1", machineId);
        return true;
    }

    public Optional<byte[]> findPhoto(UUID photoId) {
        return jdbcTemplate.query("SELECT data FROM machine_photos WHERE id = ?",
                (rs, rowNum) -> rs.getBytes("data"), photoId).stream().findFirst();
    }

    private static Machine machine(ResultSet rs, int rowNum) throws SQLException {
        boolean mine = rs.getBoolean("mine");
        String condition = rs.getString("condition");
        Place place = mine ? place(rs) : null;
        return new Machine(
                rs.getLong("id"),
                WorkerRepository.category(rs),
                rs.getString("name"),
                condition == null ? null : Condition.valueOf(condition),
                rs.getString("description"),
                RentUnit.valueOf(rs.getString("rent_unit")),
                rs.getBigDecimal("rate"),
                rs.getBigDecimal("operator_fee"),
                MarketplaceRepository.area(rs.getString("address")),
                rs.getObject("distance_km", Double.class),
                rs.getString("owner_name"),
                List.of((UUID[]) rs.getArray("photos").getArray()),
                rs.getDouble("rating"),
                rs.getInt("ratings"),
                mine,
                place,
                mine ? rs.getString("hidden_reason") : null
        );
    }

    /** Null for listings from before rentals, which have no address. */
    static Place place(ResultSet rs) throws SQLException {
        return rs.getString("address") == null || rs.getObject("latitude") == null ? null
                : new Place(rs.getString("address"), rs.getDouble("latitude"), rs.getDouble("longitude"));
    }

    private static BigDecimal rate(SaveMachine machine, RentUnit unit) {
        return machine.rentUnit() == unit ? machine.rate() : null;
    }

    private static String description(SaveMachine machine) {
        String text = machine.description();
        return text == null || text.isBlank() ? null : text.trim();
    }
}
