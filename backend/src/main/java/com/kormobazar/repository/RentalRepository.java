package com.kormobazar.repository;

import com.kormobazar.config.RentalProperties;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.MachineDtos.Machine;
import com.kormobazar.dto.MachineDtos.RentRequest;
import com.kormobazar.dto.MachineDtos.RentUnit;
import com.kormobazar.dto.MachineDtos.Rental;
import com.kormobazar.dto.WorkerProfileResponse.BusyTime;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Rentals of machines. Every change of a status is kept in machine_rental_history. */
@Repository
public class RentalRepository {

    /** Both sides count on these. They block the time of the machine and open phone number, place and chat. */
    static final String ACTIVE = "('CONFIRMED', 'HANDOVER_SUBMITTED', 'IN_USE', 'RETURN_SUBMITTED')";
    /** The machine is with a renter, maybe longer than booked. */
    private static final String OUT = "('IN_USE', 'RETURN_SUBMITTED')";
    private static final String TAKEN_UNTIL =
            "CASE WHEN r.status IN " + OUT + " THEN GREATEST(r.end_at, NOW()) ELSE r.end_at END";
    /** The first day has passed without the machine, or the first hour when it is rented by the hour. */
    private static final String NO_SHOW =
            "r.status = 'CONFIRMED' AND NOW() >= r.start_at + CASE r.rent_unit WHEN 'DAILY' THEN INTERVAL '1 day' ELSE INTERVAL '1 hour' END";
    /** From the start of the first day in Bangladesh. */
    private static final String CAN_HAND_OVER = """
            r.status = 'CONFIRMED' AND r.end_at > NOW()
            AND NOW() >= DATE_TRUNC('day', r.start_at AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka'
            AND NOT EXISTS (SELECT 1 FROM machine_rentals o WHERE o.machine_id = r.machine_id AND o.status IN %s)
            """.formatted(OUT);

    /** Parameters: viewer, viewer. Only the two sides of a rental can see it. */
    private static final String RENTAL_SQL = """
            SELECT r.*, m.name AS machine_name, m.address, m.owner_id = v.id AS mine,
                   ST_Y(m.location::geometry) AS latitude, ST_X(m.location::geometry) AS longitude,
                   other.full_name AS other_name, other.phone AS other_phone, r.end_at > NOW() AS running,
                   %s AS can_hand_over, %s AS can_report_no_show,
                   CEIL(EXTRACT(EPOCH FROM COALESCE(r.return_submitted_at, NOW()) - r.end_at)
                        / CASE r.rent_unit WHEN 'DAILY' THEN 86400 ELSE 3600 END) AS late_units,
                   ARRAY(SELECT p.id FROM machine_rental_photos p
                         WHERE p.rental_id = r.id AND p.stage = 'HANDOVER' ORDER BY p.position) AS handover_photos,
                   ARRAY(SELECT p.id FROM machine_rental_photos p
                         WHERE p.rental_id = r.id AND p.stage = 'RETURN' ORDER BY p.position) AS return_photos,
                   (SELECT ROUND(AVG(w.rating), 1) FROM machine_rental_reviews w WHERE w.reviewee_id = other.id) AS other_rating,
                   (SELECT COUNT(*) FROM machine_rental_reviews w WHERE w.reviewee_id = other.id) AS other_ratings,
                   EXISTS (SELECT 1 FROM machine_rental_reviews w
                           WHERE w.rental_id = r.id AND w.reviewer_id = v.id) AS rated,
                   (SELECT p.id FROM machine_photos p WHERE p.machine_id = m.id ORDER BY p.position LIMIT 1) AS photo
            FROM machine_rentals r
            JOIN machines m ON m.id = r.machine_id
            JOIN users v ON v.id = ?
            JOIN users other ON other.id = CASE WHEN m.owner_id = v.id THEN r.customer_id ELSE m.owner_id END
            WHERE ? IN (r.customer_id, m.owner_id)
            """.formatted(CAN_HAND_OVER, NO_SHOW);

    private final JdbcTemplate jdbcTemplate;
    private final RentalProperties properties;

    public RentalRepository(JdbcTemplate jdbcTemplate, RentalProperties properties) {
        this.jdbcTemplate = jdbcTemplate;
        this.properties = properties;
    }

    /** One move of a running rental, by the side that may make it. The SQL is fixed, nothing in it comes from a user. */
    public enum Step {
        HAND_OVER("CONFIRMED", "HANDOVER_SUBMITTED", "m.owner_id = ? AND " + CAN_HAND_OVER, null),
        CONFIRM_HANDOVER("HANDOVER_SUBMITTED", "IN_USE", "r.customer_id = ?", null),
        /** The renter did not get the machine, or the owner pressed too early. */
        REJECT_HANDOVER("HANDOVER_SUBMITTED", "CONFIRMED", "? IN (r.customer_id, m.owner_id)", null),
        GIVE_BACK("IN_USE", "RETURN_SUBMITTED", "r.customer_id = ?", "return_submitted_at = NOW()"),
        CONFIRM_RETURN("RETURN_SUBMITTED", "COMPLETED", "m.owner_id = ?", null),
        REJECT_RETURN("RETURN_SUBMITTED", "IN_USE", "m.owner_id = ?", "return_submitted_at = NULL");

        private final String from;
        private final String to;
        private final String side;
        private final String also;

        Step(String from, String to, String side, String also) {
            this.from = from;
            this.to = to;
            this.side = side;
            this.also = also;
        }
    }

    /** Who hears of a change, and the machine it is about. */
    public record Changed(Long id, Long customerId, Long ownerId, String machineName) {}

    /** What needs an answer or is still ahead first, then the newest. */
    public List<Rental> findForUser(Long userId, int limit) {
        return jdbcTemplate.query(RENTAL_SQL + """
                ORDER BY (r.status = 'REQUESTED' OR r.status IN %s) DESC, r.id DESC LIMIT ?
                """.formatted(ACTIVE), this::rental, userId, userId, limit);
    }

    public Optional<Rental> find(Long userId, Long rentalId) {
        return jdbcTemplate.query(RENTAL_SQL + " AND r.id = ?", this::rental, userId, userId, rentalId)
                .stream().findFirst();
    }

    /** Taken time from now on, earliest first. */
    public List<BusyTime> findBusyTimes(Long machineId) {
        return jdbcTemplate.query("""
                SELECT start_at, %1$s AS end_at FROM machine_rentals r
                WHERE machine_id = ? AND status IN %2$s AND %1$s >= NOW()
                ORDER BY 1 LIMIT 200
                """.formatted(TAKEN_UNTIL, ACTIVE),
                (rs, rowNum) -> new BusyTime(WorkerRepository.time(rs, "start_at"), WorkerRepository.time(rs, "end_at")),
                machineId);
    }

    public boolean isFree(Long machineId, OffsetDateTime startAt, OffsetDateTime endAt) {
        return jdbcTemplate.queryForObject("""
                SELECT NOT EXISTS (SELECT 1 FROM machine_rentals r
                                   WHERE machine_id = ? AND status IN %s
                                     AND tstzrange(start_at, %s, '[]') && tstzrange(?, ?, '()'))
                """.formatted(ACTIVE, TAKEN_UNTIL), Boolean.class, machineId, startAt, endAt);
    }

    /** Withdrawn requests count too, since every one of them reached an owner. */
    public int countCreatedInLastHour(Long customerId) {
        return jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM machine_rentals WHERE customer_id = ? AND created_at > NOW() - INTERVAL '1 hour'
                """, Integer.class, customerId);
    }

    public Long create(
            Long customerId, Machine machine, RentRequest request, OffsetDateTime startAt, OffsetDateTime endAt,
            OffsetDateTime answerBy) {
        Long id = jdbcTemplate.queryForObject("""
                INSERT INTO machine_rentals (machine_id, customer_id, start_at, end_at, rent_unit, units, rate,
                                             operator_fee, price, note, answer_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
                """, Long.class,
                machine.id(), customerId, startAt, endAt, machine.rentUnit().name(), request.units(), machine.rate(),
                request.withOperator() ? machine.operatorFee() : null, request.price(),
                request.note() == null || request.note().isBlank() ? null : request.note().trim(), answerBy);
        save(id, customerId, null, "REQUESTED");
        return id;
    }

    /** Empty when it was answered, withdrawn or too late, or belongs to someone else. */
    public Optional<Changed> answer(Long rentalId, Long ownerId, boolean accepted) {
        String status = accepted ? "CONFIRMED" : "DECLINED";
        return change("r.id = ? AND m.owner_id = ? AND r.status = 'REQUESTED' AND r.answer_by > NOW()",
                status, rentalId, ownerId).stream().findFirst()
                .map(changed -> save(changed, ownerId, "REQUESTED", status));
    }

    /** Declines the requests that no longer fit next to a confirmed rental. */
    public List<Changed> declineOverlapping(Long rentalId, Long ownerId) {
        return change("""
                r.status = 'REQUESTED' AND EXISTS (
                    SELECT 1 FROM machine_rentals c WHERE c.id = ? AND c.machine_id = r.machine_id
                       AND tstzrange(c.start_at, c.end_at) && tstzrange(r.start_at, r.end_at))
                """, "DECLINED", rentalId).stream().map(changed -> save(changed, ownerId, "REQUESTED", "DECLINED")).toList();
    }

    /** Declines everything that waits for an answer about this machine. */
    public List<Changed> declineAll(Long machineId, Long ownerId) {
        return change("r.status = 'REQUESTED' AND r.machine_id = ?", "DECLINED", machineId)
                .stream().map(changed -> save(changed, ownerId, "REQUESTED", "DECLINED")).toList();
    }

    /** The renter can also withdraw a request, the owner declines it instead. */
    public Optional<Changed> cancel(Long rentalId, Long userId, CancelRequest why) {
        for (String from : List.of("CONFIRMED", "REQUESTED")) {
            String side = from.equals("CONFIRMED") ? "? IN (r.customer_id, m.owner_id)" : "? = r.customer_id";
            Optional<Changed> changed = change(
                    "r.id = ? AND " + side + " AND r.status = '" + from + "' AND r.end_at > NOW()",
                    "CANCELLED", rentalId, userId).stream().findFirst();
            if (changed.isPresent()) {
                return changed.map(done -> saveCancel(done, userId, from, why.reason().name(),
                        why.reason() == CancelRequest.Reason.OTHER ? why.note().trim() : null));
            }
        }
        return Optional.empty();
    }

    public List<Changed> expireUnanswered() {
        return change("r.status = 'REQUESTED' AND r.answer_by <= NOW()", "EXPIRED")
                .stream().map(changed -> save(changed, null, "REQUESTED", "EXPIRED")).toList();
    }

    /** Empty when the rental is in another state or this user may not do it. */
    public Optional<Changed> advance(Long rentalId, Long userId, Step step) {
        return changeAlso("r.id = ? AND r.status = '" + step.from + "' AND " + step.side, step.to, step.also, rentalId, userId)
                .stream().findFirst().map(changed -> save(changed, userId, step.from, step.to));
    }

    /** New photos replace the ones of an earlier try. */
    public void savePhotos(Long rentalId, String stage, List<byte[]> photos) {
        jdbcTemplate.update("DELETE FROM machine_rental_photos WHERE rental_id = ? AND stage = ?", rentalId, stage);
        for (int i = 0; i < photos.size(); i++) {
            jdbcTemplate.update("INSERT INTO machine_rental_photos (rental_id, stage, position, data) VALUES (?, ?, ?, ?)",
                    rentalId, stage, i, photos.get(i));
        }
    }

    /** Empty for everyone except the two sides. */
    public Optional<byte[]> findPhoto(Long userId, Long rentalId, UUID photoId) {
        return jdbcTemplate.query("""
                SELECT p.data FROM machine_rental_photos p
                JOIN machine_rentals r ON r.id = p.rental_id
                JOIN machines m ON m.id = r.machine_id
                WHERE p.id = ? AND r.id = ? AND ? IN (r.customer_id, m.owner_id)
                """, (rs, rowNum) -> rs.getBytes("data"), photoId, rentalId, userId).stream().findFirst();
    }

    /** Ends a rental because the other side did not come. */
    public Optional<Changed> reportNoShow(Long rentalId, Long userId, boolean byOwner) {
        String side = byOwner ? "m.owner_id" : "r.customer_id";
        return change("r.id = ? AND " + side + " = ? AND " + NO_SHOW, "CANCELLED", rentalId, userId).stream().findFirst()
                .map(changed -> saveCancel(changed, userId, "CONFIRMED", byOwner ? "RENTER_NO_SHOW" : "OWNER_NO_SHOW", null));
    }

    /** Rentals that nobody started or cancelled. Nobody is blamed for these. */
    public List<Changed> closeForgotten() {
        return change("r.status = 'CONFIRMED' AND r.end_at < NOW() - INTERVAL '1 day'", "CANCELLED")
                .stream().map(changed -> saveCancel(changed, null, "CONFIRMED", "NEVER_STARTED", null)).toList();
    }

    public List<Changed> completeUnanswered(int hours) {
        return change("r.status = 'RETURN_SUBMITTED' AND r.return_submitted_at <= NOW() - make_interval(hours => ?)",
                "COMPLETED", hours).stream().map(changed -> save(changed, null, "RETURN_SUBMITTED", "COMPLETED")).toList();
    }

    /** Machines that should be back by now, each one only once. */
    public List<Changed> findNewlyOverdue() {
        return changeAlso("r.status = 'IN_USE' AND r.end_at < NOW() AND NOT r.overdue_notified", "IN_USE", "overdue_notified = TRUE");
    }

    /** False when it is not completed or was already rated by this user. */
    public boolean rate(Long rentalId, Long userId, int rating) {
        return jdbcTemplate.update("""
                INSERT INTO machine_rental_reviews (rental_id, reviewer_id, reviewee_id, rating)
                SELECT r.id, v.id, CASE WHEN m.owner_id = v.id THEN r.customer_id ELSE m.owner_id END, ?
                FROM machine_rentals r JOIN machines m ON m.id = r.machine_id JOIN users v ON v.id = ?
                WHERE r.id = ? AND r.status = 'COMPLETED' AND v.id IN (r.customer_id, m.owner_id)
                ON CONFLICT DO NOTHING
                """, rating, userId, rentalId) == 1;
    }

    public boolean hasActive(Long machineId) {
        return jdbcTemplate.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM machine_rentals
                               WHERE machine_id = ? AND status IN %s)
                """.formatted(ACTIVE), Boolean.class, machineId);
    }

    /** @param where fixed SQL from this class, values only go in as parameters */
    private List<Changed> change(String where, String status, Object... params) {
        return changeAlso(where, status, null, params);
    }

    /** @param also one more column to set, or null */
    private List<Changed> changeAlso(String where, String status, String also, Object... params) {
        Object[] all = new Object[params.length + 1];
        all[0] = status;
        System.arraycopy(params, 0, all, 1, params.length);
        return jdbcTemplate.query("""
                UPDATE machine_rentals r SET status = ?%s FROM machines m
                WHERE m.id = r.machine_id AND %s
                RETURNING r.id, r.customer_id, m.owner_id, m.name
                """.formatted(also == null ? "" : ", " + also, where),
                (rs, rowNum) -> new Changed(
                        rs.getLong("id"), rs.getLong("customer_id"), rs.getLong("owner_id"), rs.getString("name")),
                all);
    }

    private Changed saveCancel(Changed changed, Long actorId, String from, String reason, String note) {
        jdbcTemplate.update("""
                INSERT INTO machine_rental_history (rental_id, actor_id, from_status, to_status, cancel_reason, cancel_note)
                VALUES (?, ?, ?, 'CANCELLED', ?, ?)
                """, changed.id(), actorId, from, reason, note);
        return changed;
    }

    private Changed save(Changed changed, Long actorId, String from, String to) {
        save(changed.id(), actorId, from, to);
        return changed;
    }

    private void save(Long rentalId, Long actorId, String from, String to) {
        jdbcTemplate.update("""
                INSERT INTO machine_rental_history (rental_id, actor_id, from_status, to_status) VALUES (?, ?, ?, ?)
                """, rentalId, actorId, from, to);
    }

    private Rental rental(ResultSet rs, int rowNum) throws SQLException {
        String status = rs.getString("status");
        boolean mine = rs.getBoolean("mine");
        boolean active = ACTIVE.contains("'" + status + "'");
        // Only a machine that was really taken can come back late.
        boolean taken = List.of("IN_USE", "RETURN_SUBMITTED", "COMPLETED").contains(status);
        int lateUnits = taken ? Math.max(0, rs.getInt("late_units")) : 0;
        BigDecimal price = rs.getBigDecimal("price");
        BigDecimal rate = rs.getBigDecimal("rate");
        BigDecimal operatorFee = rs.getBigDecimal("operator_fee");
        int units = rs.getInt("units");
        BigDecimal perUnit = operatorFee == null ? rate : rate.add(operatorFee);
        return new Rental(
                rs.getLong("id"),
                rs.getLong("machine_id"),
                rs.getString("machine_name"),
                rs.getObject("photo", UUID.class),
                mine,
                rs.getString("other_name"),
                active ? rs.getString("other_phone") : null,
                WorkerRepository.time(rs, "start_at"),
                WorkerRepository.time(rs, "end_at"),
                RentUnit.valueOf(rs.getString("rent_unit")),
                units,
                rate,
                operatorFee,
                perUnit.multiply(BigDecimal.valueOf(units)),
                price,
                rs.getString("note"),
                status,
                WorkerRepository.time(rs, "answer_by"),
                rs.getBoolean("running") && (status.equals("CONFIRMED") || (status.equals("REQUESTED") && !mine)),
                MarketplaceRepository.area(rs.getString("address")),
                active ? MachineRepository.place(rs) : null,
                rs.getDouble("other_rating"),
                rs.getInt("other_ratings"),
                rs.getBoolean("can_hand_over"),
                rs.getBoolean("can_report_no_show"),
                List.of((UUID[]) rs.getArray("handover_photos").getArray()),
                List.of((UUID[]) rs.getArray("return_photos").getArray()),
                lateUnits,
                price.multiply(BigDecimal.valueOf(lateUnits)).divide(BigDecimal.valueOf(units), 2, RoundingMode.HALF_UP),
                BigDecimal.valueOf(lateUnits > 0 ? properties.lateFine() : 0),
                rs.getBoolean("rated")
        );
    }
}
