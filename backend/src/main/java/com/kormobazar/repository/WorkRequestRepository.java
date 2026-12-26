package com.kormobazar.repository;

import com.kormobazar.config.MatchingProperties;
import com.kormobazar.config.MatchingSettings;
import com.kormobazar.dto.Bill;
import com.kormobazar.dto.CreateWorkRequest;
import com.kormobazar.dto.WorkRequestResponse.AcceptedWorker;
import com.kormobazar.dto.WorkRequestResponse.Details;
import com.kormobazar.model.UserRole;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Bookings from all sources: matching, dispatch, slot holds and guarded status changes. */
@Repository
public class WorkRequestRepository {

    /** A booking made on an earlier day than the work starts, in Bangladesh time, needs the advance payment. */
    private static final String IS_ADVANCE = """
            (r.start_at AT TIME ZONE 'Asia/Dhaka')::date > (r.created_at AT TIME ZONE 'Asia/Dhaka')::date""";

    /**
     * Confirmed work can be cancelled until the worker presses start at the place of work, also after the booked time.
     */
    static final String CAN_CANCEL = """
            r.status = 'CONFIRMED' AND r.completion_submitted_by IS NULL AND r.work_started_at IS NULL
            AND r.disputed_at IS NULL""";

    /** An admin is needed, since one side said no to the end of the work. */
    private static final String CAN_DISPUTE = """
            r.status = 'CONFIRMED' AND r.rejected_submitted_at IS NOT NULL AND r.disputed_at IS NULL""";

    /** See help in the DTO of a booking. Takes the side that looks at it, customer or worker. */
    static final String HELP = """
            CASE WHEN
            """ + CAN_DISPUTE + """
             THEN 'ASK'
            WHEN r.status = 'CONFIRMED' AND r.disputed_at IS NOT NULL THEN
                (SELECT CASE WHEN d.%s_statement IS NULL THEN 'ANSWER' ELSE 'WAITING' END
                 FROM disputes d WHERE d.request_id = r.id) END""";

    /** Who ended the request r: CUSTOMER, WORKER, NO_SHOW or ADMIN. */
    static final String CANCELLED_BY = """
            CASE WHEN r.status = 'CANCELLED' THEN
                (SELECT CASE WHEN h.cancel_reason = 'WORKER_NO_SHOW' THEN 'NO_SHOW'
                             WHEN h.cancel_reason = 'ADMIN_DISPUTE' THEN 'ADMIN'
                             WHEN h.actor_id = r.customer_id THEN 'CUSTOMER'
                             WHEN h.actor_id = r.assigned_worker_id THEN 'WORKER' END
                 FROM work_request_history h WHERE h.request_id = r.id AND h.to_status = 'CANCELLED') END AS cancelled_by""";

    /** Kept as the reason of a cancellation. The customer cannot send it as an own reason. */
    static final String NO_SHOW = "WORKER_NO_SHOW";

    /** An admin ended the work. The history names the side whose fault it was, so it counts like their cancellation. */
    static final String ADMIN_DISPUTE = "ADMIN_DISPUTE";

    /**
     * The booked time has come and the worker has not pressed start, also when the worker claims to be done.
     * Work that was booked to start right away gives the worker an hour to come.
     */
    private static final String CAN_REPORT_NO_SHOW = """
            r.status = 'CONFIRMED' AND r.work_started_at IS NULL AND r.disputed_at IS NULL
            AND r.completion_submitted_by IS DISTINCT FROM r.customer_id
            AND NOW() >= r.start_at + CASE WHEN r.kind = 'LIVE' OR r.start_at <= r.created_at + INTERVAL '5 minutes'
                                           THEN INTERVAL '1 hour' ELSE INTERVAL '0' END""";

    /** From an hour before the booked time, since workers can be early. */
    static final String CAN_START = """
            r.status = 'CONFIRMED' AND r.completion_submitted_by IS NULL AND r.work_started_at IS NULL
            AND r.disputed_at IS NULL AND NOW() >= r.start_at - INTERVAL '1 hour'""";

    /** Read with {@link #bill}. */
    static final String BILL_COLUMNS = """
            r.offer_amount AS price, r.completion_submitted_at IS NOT NULL AS billed,
            COALESCE(r.extra_minutes, 0) AS extra_minutes, COALESCE(r.extra_amount, 0) AS extra_amount,
            (SELECT p.amount FROM advance_payments p WHERE p.request_id = r.id AND p.status = 'PAID') AS advance_paid""";

    /** Takes the number of free cancellations. Only internal, the public rating does not change. */
    private static final String CANCELS_OFTEN = """
            (SELECT COUNT(*) FROM work_request_history h JOIN work_requests x ON x.id = h.request_id
             WHERE x.customer_id = r.customer_id AND x.kind = 'LIVE' AND h.actor_id = x.customer_id
               AND h.from_status = 'CONFIRMED' AND h.to_status = 'CANCELLED'
               AND h.cancel_reason IS DISTINCT FROM 'WORKER_NO_SHOW') > ?""";

    /**
     * Points of a worker for a live request. Takes the weights of distance, jobs, cancellations and price, with the
     * radius in km after the first. 20 completed jobs give all points for jobs. Fewer than 5 confirmed jobs count
     * as 5 for the share of cancellations, so one early cancellation does not ruin a new worker.
     */
    private static final String SCORE = """
            ? * (1 - e.distance_m / (? * 1000))
            + ? * LEAST(e.jobs_done, 20) / 20.0
            - ? * e.jobs_cancelled / GREATEST(e.jobs_done + e.jobs_cancelled, 5)::float8
            + ? * COALESCE(LEAST(1, e.offer_amount / NULLIF(e.usual_price, 0)), 0.5)""";

    private static final String COMPLETION_UNANSWERED =
            "r.status = 'CONFIRMED' AND r.disputed_at IS NULL AND r.completion_submitted_at <= NOW() - make_interval(hours => ?)";

    private static final String BOOKING_COLUMNS = "r.id, r.kind, r.customer_id, r.assigned_worker_id, r.job_post_id, r.job_area, r.auto_accepted";

    private static final RowMapper<Booking> BOOKING = (rs, rowNum) -> new Booking(
            rs.getLong("id"),
            rs.getString("kind"),
            rs.getLong("customer_id"),
            rs.getObject("assigned_worker_id", Long.class),
            rs.getObject("job_post_id", Long.class),
            rs.getString("job_area"),
            rs.getBoolean("auto_accepted"),
            rs.getString("old_status")
    );

    private final JdbcTemplate jdbcTemplate;
    private final MatchingSettings matching;

    public WorkRequestRepository(JdbcTemplate jdbcTemplate, MatchingSettings matching) {
        this.jdbcTemplate = jdbcTemplate;
        this.matching = matching;
    }

    /**
     * Who is part of a booking.
     *
     * @param autoAccepted the worker was not asked, because the customer took the listed price
     * @param workerId null while a live request is still searching
     * @param oldStatus the status before the change that returned this
     */
    public record Booking(
            Long id, String kind, Long customerId, Long workerId, Long jobPostId, String area, boolean autoAccepted,
            String oldStatus) {}

    /** A live request. Empty when the category is not an active labor category. */
    public Optional<Long> create(Long customerId, CreateWorkRequest request) {
        String sql = """
                INSERT INTO work_requests (customer_id, category_id, note, offer_amount, job_area, job_address,
                                           job_location, start_at, end_at, search_expires_at)
                SELECT ?, c.id, ?, ?, ?, ?, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?, ?,
                       NOW() + make_interval(mins => ?)
                FROM categories c
                WHERE c.id = ? AND c.domain = 'LABOR' AND c.is_active
                RETURNING id
                """;
        return jdbcTemplate.queryForList(
                sql, Long.class,
                customerId, request.note(), request.offerAmount(), request.area().trim(), request.address().trim(),
                request.longitude(), request.latitude(), request.startAt(), request.endAt(),
                matching.get().searchMinutes(), request.categoryId()
        ).stream().findFirst();
    }

    /** Asks one worker. Empty when the worker is not available for this kind of work. */
    public Optional<Long> createDirect(Long customerId, CreateWorkRequest request) {
        MatchingProperties terms = matching.get();
        return jdbcTemplate.queryForList("""
                INSERT INTO work_requests (kind, status, assigned_worker_id, customer_id, category_id, note, offer_amount,
                                           job_area, job_address, job_location, start_at, end_at, search_expires_at,
                                           advance_amount, advance_customer_share, advance_worker_share)
                SELECT 'DIRECT', 'REQUESTED', u.id, ?, c.id, ?, ?, ?, ?,
                       ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, t.start_at, ?,
                       LEAST(NOW() + make_interval(hours => ?),
                             GREATEST(t.start_at, NOW() + make_interval(mins => ?))),
                       ?, ?, ?
                FROM users u
                CROSS JOIN categories c
                CROSS JOIN (SELECT ?::timestamptz AS start_at) t
                WHERE u.id = ? AND u.is_active AND u.suspended_at IS NULL AND u.role = 'WORKER'
                  AND c.id = ? AND c.domain = 'LABOR' AND c.is_active
                  AND (EXISTS (SELECT 1 FROM worker_skills s WHERE s.worker_id = u.id AND s.category_id = c.id)
                    OR EXISTS (SELECT 1 FROM service_offerings g WHERE g.provider_id = u.id AND g.category_id = c.id
                                                                   AND g.availability_status = 'AVAILABLE' AND g.hidden_at IS NULL))
                RETURNING id
                """, Long.class,
                customerId, request.note(), request.offerAmount(), request.area().trim(), request.address().trim(),
                request.longitude(), request.latitude(), request.endAt(),
                terms.bookingReplyHours(), terms.searchMinutes(),
                terms.advanceAmount(), terms.cancelCustomerShare(), terms.cancelWorkerShare(), request.startAt(),
                request.workerId(), request.categoryId()
        ).stream().findFirst();
    }

    /** The booking of an accepted applicant, with the time, place and wage of the job post. */
    public Long createForJob(Long jobId, Long workerId) {
        MatchingProperties terms = matching.get();
        return jdbcTemplate.queryForObject("""
                INSERT INTO work_requests (kind, status, job_post_id, assigned_worker_id, customer_id, category_id, note,
                                           offer_amount, job_area, job_address, job_location, start_at, end_at,
                                           search_expires_at, advance_amount, advance_customer_share, advance_worker_share)
                SELECT 'JOB', 'REQUESTED', id, ?, customer_id, category_id, LEFT(description, 500), wage, job_area,
                       COALESCE(job_address, job_area), job_location, start_at, end_at, NOW(), ?, ?, ?
                FROM job_posts WHERE id = ?
                RETURNING id
                """, Long.class, workerId, terms.advanceAmount(), terms.cancelCustomerShare(), terms.cancelWorkerShare(), jobId);
    }

    /**
     * What this work costs at the worker's own price, for work inside one day. Hourly services count the hours,
     * a day or a whole job has one price. Without a service it is the daily wage. Empty when there is no such price.
     */
    public Optional<BigDecimal> findListedTotal(CreateWorkRequest request) {
        return jdbcTemplate.queryForList("""
                SELECT CASE WHEN g.price_unit = 'HOURLY'
                            THEN ROUND(g.base_price * EXTRACT(EPOCH FROM ?::timestamptz - ?::timestamptz) / 3600, 2)
                            WHEN g.id IS NOT NULL THEN g.base_price
                            ELSE wp.expected_daily_wage END AS total
                FROM users u
                LEFT JOIN worker_profiles wp ON wp.user_id = u.id
                LEFT JOIN service_offerings g ON g.id = ? AND g.provider_id = u.id AND g.category_id = ?
                                             AND g.availability_status = 'AVAILABLE' AND g.hidden_at IS NULL
                WHERE u.id = ? AND (?::bigint IS NULL OR g.id IS NOT NULL)
                """, BigDecimal.class,
                request.endAt(), request.startAt(), request.gigId(), request.categoryId(),
                request.workerId(), request.gigId()
        ).stream().filter(Objects::nonNull).findFirst();
    }

    /** These days share one advance from now on. */
    public void setGroup(List<Long> requestIds) {
        requestIds.forEach(id ->
                jdbcTemplate.update("UPDATE work_requests SET group_id = ? WHERE id = ?", requestIds.getFirst(), id));
    }

    /**
     * Until the end of the transaction nobody else can decide where the advance of these days goes. Call it after
     * the change of the booking itself, so that every transaction locks in the same order. Does nothing for a single day.
     * Bookings are locked with NO KEY everywhere, since giving a payment to a day has to work while that day is locked.
     */
    public void lockGroup(Long requestId) {
        jdbcTemplate.query("""
                SELECT pg_advisory_xact_lock(hashtext('work_requests.group_id'), group_id::int)
                FROM work_requests WHERE id = ? AND group_id IS NOT NULL
                """, rs -> {}, requestId);
    }

    public void markAutoAccepted(Long requestId) {
        jdbcTemplate.update("UPDATE work_requests SET auto_accepted = TRUE WHERE id = ?", requestId);
    }

    /** False when the worker is booked then. */
    public boolean isFree(Long workerId, OffsetDateTime startAt, OffsetDateTime endAt) {
        return jdbcTemplate.queryForList("""
                SELECT 1 FROM worker_reservations
                WHERE worker_id = ? AND status <> 'RELEASED' AND during && tstzrange(?, ?) LIMIT 1
                """, Integer.class, workerId, startAt, endAt).isEmpty();
    }

    /** True when the place is inside the distance the worker travels, or the worker has no saved place. */
    public boolean isWithinReach(Long workerId, double latitude, double longitude) {
        return Boolean.TRUE.equals(jdbcTemplate.queryForObject("""
                SELECT u.location IS NULL OR wp.user_id IS NULL OR ST_DWithin(
                    u.location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, wp.service_radius_km * 1000)
                FROM users u LEFT JOIN worker_profiles wp ON wp.user_id = u.id WHERE u.id = ?
                """, Boolean.class, longitude, latitude, workerId));
    }

    public int countCreatedInLastHour(Long customerId) {
        return jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM work_requests
                WHERE customer_id = ? AND kind <> 'JOB' AND replaces_id IS NULL AND created_at > NOW() - INTERVAL '1 hour'
                """, Integer.class, customerId);
    }

    /** Waiting bookings first, then confirmed ones, then the newest. */
    public List<Details> findForCustomer(Long customerId, int limit) {
        return jdbcTemplate.query("""
                SELECT r.id, r.kind, r.status, r.note, r.offer_amount, r.job_area, r.job_address, r.start_at, r.end_at,
                       r.auto_accepted, r.advance_amount,
                       CASE r.completion_submitted_by WHEN r.customer_id THEN 'CUSTOMER' WHEN r.assigned_worker_id THEN 'WORKER' END AS completion_by,
                       (%s) AS cancellable, (%s) AS can_report_no_show, (%s) AS on_the_way, (%s) AS help, r.replaces_id IS NOT NULL AS replacement,
                       (SELECT n.id FROM work_requests n WHERE n.replaces_id = r.id) AS replaced_by,
                       r.work_started_at, %s,
                       ROUND(r.offer_amount * 3600 / EXTRACT(EPOCH FROM r.end_at - r.start_at) + ?) AS extra_rate,
                       %s,
                       CASE WHEN r.status = 'CONFIRMED' THEN
                           (SELECT r.advance_customer_share::numeric FROM advance_payments a WHERE a.request_id = r.id AND a.status = 'PAID'
                               AND NOT EXISTS (SELECT 1 FROM work_requests o
                                               WHERE o.group_id = r.group_id AND o.id <> r.id AND o.status = 'CONFIRMED'))
                       ELSE (SELECT SUM(o.amount) FROM payouts o JOIN advance_payments a ON a.id = o.payment_id
                             WHERE a.request_id = r.id AND o.user_id = r.customer_id) END AS refund,
                       (SELECT COUNT(*) FROM work_requests o WHERE o.group_id = r.group_id AND o.status = r.status) AS shared_days,
                       ST_Y(r.job_location::geometry) AS latitude, ST_X(r.job_location::geometry) AS longitude,
                       c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon,
                       GREATEST(0, CEIL(EXTRACT(EPOCH FROM
                           CASE WHEN r.status = 'OPEN' THEN r.search_expires_at ELSE r.hold_expires_at END
                           - NOW())))::int AS seconds_left,
                       (SELECT COUNT(*) FROM work_request_dispatches a
                        WHERE a.request_id = r.id AND a.sent_at >= r.created_at) AS workers_asked,
                       w.id AS worker_id, w.username AS worker_username, w.full_name AS worker_name, wp.experience_years,
                       d.distance_m::float8 / 1000 AS distance_km,
                       CASE WHEN r.status = 'CONFIRMED' THEN w.phone END AS worker_phone
                FROM work_requests r
                JOIN categories c ON c.id = r.category_id
                LEFT JOIN users w ON w.id = r.assigned_worker_id
                LEFT JOIN worker_profiles wp ON wp.user_id = w.id
                LEFT JOIN work_request_dispatches d ON d.request_id = r.id AND d.worker_id = w.id
                WHERE r.customer_id = ?
                ORDER BY (r.status IN ('OPEN', 'HELD', 'AWAITING_PAYMENT', 'REQUESTED')) DESC, (r.status = 'CONFIRMED') DESC, r.id DESC
                LIMIT ?
                """.formatted(CAN_CANCEL, CAN_REPORT_NO_SHOW, CAN_START, HELP.formatted("customer"), BILL_COLUMNS, CANCELLED_BY),
                (rs, rowNum) -> new Details(
                        rs.getLong("id"),
                        rs.getString("kind"),
                        rs.getString("status"),
                        WorkerRepository.category(rs),
                        rs.getString("note"),
                        rs.getBigDecimal("offer_amount"),
                        rs.getString("job_area"),
                        rs.getString("job_address"),
                        rs.getDouble("latitude"),
                        rs.getDouble("longitude"),
                        WorkerRepository.time(rs, "start_at"),
                        WorkerRepository.time(rs, "end_at"),
                        // GREATEST skips nulls, so the finished states have to be left out here.
                        List.of("OPEN", "HELD", "AWAITING_PAYMENT").contains(rs.getString("status")) ? rs.getInt("seconds_left") : null,
                        rs.getInt("workers_asked"),
                        rs.getObject("worker_id") == null ? null : new AcceptedWorker(
                                rs.getLong("worker_id"),
                                rs.getString("worker_username"),
                                rs.getString("worker_name"),
                                rs.getInt("experience_years"),
                                rs.getObject("distance_km", Double.class),
                                rs.getString("worker_phone")
                        ),
                        rs.getBoolean("auto_accepted"),
                        rs.getInt("advance_amount"),
                        rs.getInt("shared_days"),
                        rs.getString("completion_by"),
                        rs.getBoolean("cancellable"),
                        rs.getBoolean("can_report_no_show"),
                        rs.getBoolean("on_the_way"),
                        rs.getString("cancelled_by"),
                        rs.getBoolean("replacement"),
                        rs.getObject("replaced_by", Long.class),
                        rs.getBigDecimal("refund"),
                        WorkerRepository.time(rs, "work_started_at"),
                        rs.getBigDecimal("extra_rate"),
                        bill(rs),
                        rs.getString("help")
                ),
                matching.get().extraHourlyFee(), customerId, limit
        );
    }

    /** Open requests that nobody is thinking about right now. New ones of customers who often cancel wait a moment. */
    public List<Long> findRequestsToDispatch() {
        return jdbcTemplate.queryForList("""
                SELECT r.id FROM work_requests r
                WHERE r.status = 'OPEN'
                  AND NOT EXISTS (SELECT 1 FROM work_request_dispatches d WHERE d.request_id = r.id AND d.status = 'PENDING')
                  AND (r.replaces_id IS NOT NULL OR r.created_at <= NOW() - make_interval(secs => ?) OR NOT %s)
                ORDER BY r.created_at
                """.formatted(CANCELS_OFTEN), Long.class, matching.get().cancelDelaySeconds(), matching.get().freeCancels());
    }

    /**
     * Sends the request to the next group of eligible workers, best {@link #SCORE} first, and returns who was reached.
     * Only workers with this kind of work in their profile count. Low rated ones never share a group with others,
     * so they are asked later, or first when the customer often cancels. After a worker cancelled everyone is asked
     * by distance alone, since a replacement has to come fast. A closed app still counts as reachable when the phone gets web push.
     */
    public List<Long> dispatchNextBatch(Long requestId, int radiusKm) {
        String sql = """
                INSERT INTO work_request_dispatches (request_id, worker_id, distance_m, expires_at)
                SELECT request_id, worker_id, distance_m, NOW() + make_interval(secs => ?)
                FROM (
                    SELECT e.*, CASE WHEN e.replacement THEN 0 ELSE %s END AS score, RANK() OVER (
                        ORDER BY NOT e.replacement AND COALESCE(e.rating < ?, FALSE) <> e.cancels_often) AS place
                    FROM (
                        SELECT r.id AS request_id, wp.user_id AS worker_id, wp.experience_years, r.offer_amount,
                               r.replaces_id IS NOT NULL AS replacement, %s AS cancels_often,
                               ST_Distance(wp.live_location, r.job_location) AS distance_m,
                               (SELECT AVG(v.rating) FROM reviews v WHERE v.reviewee_id = wp.user_id AND v.hidden_at IS NULL) AS rating,
                               (SELECT COUNT(*) FROM work_requests x
                                WHERE x.assigned_worker_id = wp.user_id AND x.status = 'COMPLETED') AS jobs_done,
                               (SELECT COUNT(*) FROM work_requests x JOIN work_request_history h ON h.request_id = x.id
                                WHERE x.assigned_worker_id = wp.user_id AND (h.actor_id = wp.user_id OR h.cancel_reason = 'WORKER_NO_SHOW')
                                  AND h.from_status = 'CONFIRMED' AND h.to_status = 'CANCELLED' AND NOT h.excused) AS jobs_cancelled,
                               COALESCE((SELECT MIN(CASE WHEN g.price_unit = 'HOURLY'
                                                         THEN g.base_price * EXTRACT(EPOCH FROM r.end_at - r.start_at) / 3600
                                                         ELSE g.base_price END)
                                         FROM service_offerings g
                                         WHERE g.provider_id = wp.user_id AND g.category_id = r.category_id
                                           AND g.availability_status = 'AVAILABLE' AND g.hidden_at IS NULL), wp.expected_daily_wage) AS usual_price
                        FROM work_requests r
                        JOIN worker_skills ws ON ws.category_id = r.category_id
                        JOIN worker_profiles wp ON wp.user_id = ws.worker_id
                        JOIN users u ON u.id = wp.user_id
                        WHERE r.id = ? AND r.status = 'OPEN'
                          AND u.is_active AND u.suspended_at IS NULL AND u.role = 'WORKER'
                          AND wp.is_online
                          AND (wp.last_seen_at > NOW() - make_interval(secs => ?)
                            OR EXISTS (SELECT 1 FROM push_subscriptions p WHERE p.user_id = wp.user_id))
                          AND ST_DWithin(wp.live_location, r.job_location, LEAST(?, wp.service_radius_km) * 1000)
                          AND NOT EXISTS (SELECT 1 FROM worker_reservations wr
                                          WHERE wr.worker_id = wp.user_id AND wr.status <> 'RELEASED'
                                            AND wr.during && tstzrange(r.start_at, r.end_at))
                          AND NOT EXISTS (SELECT 1 FROM work_request_dispatches d
                                          WHERE d.worker_id = wp.user_id AND (d.request_id = r.id OR d.status = 'PENDING'))
                    ) e
                ) ranked
                WHERE place = 1
                ORDER BY score DESC, distance_m, experience_years DESC
                LIMIT ?
                ON CONFLICT DO NOTHING
                RETURNING worker_id
                """.formatted(SCORE, CANCELS_OFTEN);
        return jdbcTemplate.queryForList(
                sql, Long.class, matching.get().responseWindowSeconds(),
                matching.get().distanceWeight(), radiusKm, matching.get().jobsWeight(), matching.get().cancelWeight(), matching.get().priceWeight(),
                matching.get().lowRating(), matching.get().freeCancels(), requestId,
                matching.get().presenceTimeoutSeconds(), radiusKm, matching.get().batchSize()
        );
    }

    /** Locks the request, so of several workers accepting together only the first gets it. */
    public Optional<Long> lockOpenRequest(Long dispatchId, Long workerId) {
        return jdbcTemplate.queryForList("""
                SELECT r.id
                FROM work_request_dispatches d
                JOIN work_requests r ON r.id = d.request_id
                WHERE d.id = ? AND d.worker_id = ? AND d.status = 'PENDING' AND d.expires_at > NOW() AND r.status = 'OPEN'
                FOR NO KEY UPDATE OF r
                """, Long.class, dispatchId, workerId).stream().findFirst();
    }

    /** Locks a booking this worker was asked for and has not answered. */
    public Optional<Booking> lockAsked(Long requestId, Long workerId) {
        return jdbcTemplate.query("SELECT r.status AS old_status, " + BOOKING_COLUMNS + """
                 FROM work_requests r
                WHERE r.id = ? AND r.assigned_worker_id = ? AND r.kind = 'DIRECT' AND r.status = 'REQUESTED'
                  AND r.search_expires_at > NOW()
                FOR NO KEY UPDATE
                """, BOOKING, requestId, workerId).stream().findFirst();
    }

    public void declineAsked(Long requestId, Long workerId) {
        changeStatus(requestId, "REQUESTED", "DECLINED", workerId);
    }

    /**
     * Reserves the time and returns the new status: HELD, or AWAITING_PAYMENT for an advance booking.
     * `actorId` made it happen. Fails with DataIntegrityViolationException when the worker already has work in that time.
     */
    public String holdSlot(Long requestId, Long workerId, Long actorId) {
        jdbcTemplate.update("""
                INSERT INTO worker_reservations (worker_id, request_id, during)
                SELECT ?, id, tstzrange(start_at, end_at) FROM work_requests WHERE id = ?
                """, workerId, requestId);
        jdbcTemplate.update("""
                UPDATE work_requests
                SET assigned_worker_id = ?, hold_expires_at = NOW() + make_interval(mins => ?)
                WHERE id = ?
                """, workerId, matching.get().holdMinutes(), requestId);
        String before = jdbcTemplate.queryForObject(
                "SELECT status FROM work_requests WHERE id = ?", String.class, requestId);
        String after = jdbcTemplate.queryForObject(
                "SELECT CASE WHEN r.kind <> 'LIVE' AND " + IS_ADVANCE
                        + " THEN 'AWAITING_PAYMENT' ELSE 'HELD' END FROM work_requests r WHERE r.id = ?",
                String.class, requestId);
        changeStatus(requestId, before, after, actorId);
        jdbcTemplate.update("""
                UPDATE work_request_dispatches
                SET status = CASE WHEN worker_id = ? THEN 'ACCEPTED' ELSE 'CLOSED' END, responded_at = NOW()
                WHERE request_id = ? AND status = 'PENDING'
                """, workerId, requestId);
        return after;
    }

    public boolean decline(Long dispatchId, Long workerId) {
        return jdbcTemplate.update("""
                UPDATE work_request_dispatches SET status = 'DECLINED', responded_at = NOW()
                WHERE id = ? AND worker_id = ? AND status = 'PENDING'
                """, dispatchId, workerId) == 1;
    }

    public void closePendingFor(Long workerId) {
        jdbcTemplate.update(
                "UPDATE work_request_dispatches SET status = 'CLOSED' WHERE worker_id = ? AND status = 'PENDING'",
                workerId
        );
    }

    /**
     * Turns a running hold into a confirmed reservation. Empty when the hold is gone or not this customer's.
     * An advance booking is AWAITING_PAYMENT instead of HELD, so it can never be confirmed from here.
     */
    public Optional<Booking> confirm(Long requestId, Long customerId) {
        return confirm(lockOwn(requestId, customerId, "r.status = 'HELD' AND r.hold_expires_at > NOW()"), customerId);
    }

    /**
     * After the gateway has verified the advance. Works a moment after the countdown too, while the slot is still held.
     * One payment confirms every day that was booked together. Empty when all are over, cancelled or already paid.
     */
    public List<Booking> confirmPaid(Long requestId, Long customerId) {
        List<Booking> held = jdbcTemplate.query("SELECT r.status AS old_status, " + BOOKING_COLUMNS + """
                 FROM work_requests r
                WHERE (r.id = ? OR r.group_id = (SELECT g.group_id FROM work_requests g WHERE g.id = ?))
                  AND r.customer_id = ? AND r.status = 'AWAITING_PAYMENT'
                ORDER BY r.id
                FOR NO KEY UPDATE
                """, BOOKING, requestId, requestId, customerId);
        held.forEach(booking -> confirm(Optional.of(booking), customerId));
        return held;
    }

    private Optional<Booking> confirm(Optional<Booking> held, Long customerId) {
        if (held.isPresent()) {
            Long requestId = held.get().id();
            changeStatus(requestId, held.get().oldStatus(), "CONFIRMED", customerId);
            jdbcTemplate.update(
                    "UPDATE worker_reservations SET status = 'CONFIRMED' WHERE request_id = ? AND status = 'HOLD'",
                    requestId
            );
        }
        return held;
    }

    /** Stops the search or gives the held slot back. Empty when it is over, confirmed or not this customer's. */
    public Optional<Booking> cancel(Long requestId, Long customerId) {
        Optional<Booking> active = lockOwn(
                requestId, customerId, "r.status IN ('OPEN', 'REQUESTED', 'HELD', 'AWAITING_PAYMENT')");
        if (active.isPresent()) {
            changeStatus(requestId, active.get().oldStatus(), "CANCELLED", customerId);
            jdbcTemplate.update(
                    "UPDATE worker_reservations SET status = 'RELEASED' WHERE request_id = ? AND status = 'HOLD'",
                    requestId
            );
            jdbcTemplate.update(
                    "UPDATE work_request_dispatches SET status = 'CLOSED' WHERE request_id = ? AND status = 'PENDING'",
                    requestId
            );
        }
        return active;
    }

    /** One side gives up confirmed work and the time is free again. Empty when it is too late or not theirs. */
    public Optional<Booking> cancelConfirmed(Long requestId, Long userId) {
        Optional<Booking> booking = jdbcTemplate.query("SELECT r.status AS old_status, " + BOOKING_COLUMNS
                        + " FROM work_requests r WHERE r.id = ? AND ? IN (r.customer_id, r.assigned_worker_id) AND "
                        + CAN_CANCEL + " FOR NO KEY UPDATE",
                BOOKING, requestId, userId).stream().findFirst();
        booking.ifPresent(found -> endConfirmed(requestId, userId));
        return booking;
    }

    /** The customer says that the worker did not come. Empty when it is too early, already started or not theirs. */
    public Optional<Booking> cancelNoShow(Long requestId, Long customerId) {
        Optional<Booking> booking = lockOwn(requestId, customerId, CAN_REPORT_NO_SHOW);
        if (booking.isPresent()) {
            endConfirmed(requestId, customerId);
            saveCancelReason(requestId, NO_SHOW, null);
        }
        return booking;
    }

    private void endConfirmed(Long requestId, Long actorId) {
        changeStatus(requestId, "CONFIRMED", "CANCELLED", actorId);
        jdbcTemplate.update("UPDATE worker_reservations SET status = 'RELEASED' WHERE request_id = ?", requestId);
    }

    /** A request is cancelled once, so there is one row. */
    public void saveCancelReason(Long requestId, String reason, String note) {
        jdbcTemplate.update("""
                UPDATE work_request_history SET cancel_reason = ?, cancel_note = ?
                WHERE request_id = ? AND to_status = 'CANCELLED'
                """, reason, note, requestId);
    }

    /**
     * Searches again after the worker of a live request cancelled. The clock stood still since that worker accepted,
     * so only the rest of the search time is left. Work that should have started already starts now, equally long.
     * Empty when the customer has another live request by now or is suspended.
     */
    public Optional<Long> searchAgain(Long requestId) {
        Optional<Long> next = jdbcTemplate.queryForList("""
                INSERT INTO work_requests (customer_id, category_id, note, offer_amount, job_area, job_address,
                                           job_location, start_at, end_at, search_expires_at, replaces_id)
                SELECT r.customer_id, r.category_id, r.note, r.offer_amount, r.job_area, r.job_address, r.job_location,
                       GREATEST(r.start_at, NOW()), r.end_at + (GREATEST(r.start_at, NOW()) - r.start_at),
                       NOW() + GREATEST(r.search_expires_at - d.responded_at, make_interval(mins => ?)), r.id
                FROM work_requests r
                JOIN work_request_dispatches d ON d.request_id = r.id AND d.worker_id = r.assigned_worker_id
                JOIN users u ON u.id = r.customer_id
                WHERE r.id = ? AND r.kind = 'LIVE' AND u.suspended_at IS NULL
                ON CONFLICT DO NOTHING
                RETURNING id
                """, Long.class, matching.get().replacementMinMinutes(), requestId).stream().findFirst();
        // Who said no or cancelled is not asked again.
        next.ifPresent(nextId -> jdbcTemplate.update("""
                INSERT INTO work_request_dispatches (request_id, worker_id, distance_m, status, sent_at, expires_at)
                SELECT ?, worker_id, distance_m, 'DECLINED', sent_at, expires_at
                FROM work_request_dispatches WHERE request_id = ? AND status IN ('DECLINED', 'ACCEPTED')
                """, nextId, requestId));
        return next;
    }

    /**
     * What the emails about a booking say.
     *
     * @param advancePaid null when no advance was paid, as for work on the same day
     * @param startedAt null when the worker did not press the start button
     * @param completedAt when the work was done, null until one side has said so
     * @param bill null until one side has said that the work is done
     * @param days starts of all confirmed days that share the advance, empty for a single day
     */
    public record Receipt(
            Long requestId, String category, String area, BigDecimal price, BigDecimal advancePaid,
            OffsetDateTime startAt, OffsetDateTime endAt, OffsetDateTime startedAt, OffsetDateTime completedAt, Bill bill,
            Long customerId, String customerName, String customerEmail, String workerName, String workerEmail,
            List<OffsetDateTime> days) {}

    public Receipt findReceipt(Long requestId) {
        return jdbcTemplate.queryForObject("""
                SELECT r.id, COALESCE(c.name_bn, c.name) AS category, r.job_area, r.offer_amount,
                       r.start_at, r.end_at, r.work_started_at, r.completion_submitted_at, %s,
                       u.id AS customer_id, u.full_name AS customer_name, u.email AS customer_email,
                       w.full_name AS worker_name, w.email AS worker_email,
                       ARRAY(SELECT o.start_at FROM work_requests o
                             WHERE o.group_id = r.group_id AND o.status = 'CONFIRMED' ORDER BY o.start_at) AS days
                FROM work_requests r
                JOIN categories c ON c.id = r.category_id
                JOIN users u ON u.id = r.customer_id
                JOIN users w ON w.id = r.assigned_worker_id
                WHERE r.id = ?
                """.formatted(BILL_COLUMNS),
                (rs, rowNum) -> new Receipt(
                        rs.getLong("id"),
                        rs.getString("category"),
                        rs.getString("job_area"),
                        rs.getBigDecimal("offer_amount"),
                        rs.getBigDecimal("advance_paid"),
                        WorkerRepository.time(rs, "start_at"),
                        WorkerRepository.time(rs, "end_at"),
                        WorkerRepository.time(rs, "work_started_at"),
                        WorkerRepository.time(rs, "completion_submitted_at"),
                        bill(rs),
                        rs.getLong("customer_id"),
                        rs.getString("customer_name"),
                        rs.getString("customer_email"),
                        rs.getString("worker_name"),
                        rs.getString("worker_email"),
                        Arrays.stream((Timestamp[]) rs.getArray("days").getArray())
                                .map(day -> day.toInstant().atOffset(ZoneOffset.UTC)).toList()
                ),
                requestId);
    }

    static Bill bill(ResultSet rs) throws SQLException {
        return !rs.getBoolean("billed") ? null : Bill.of(
                rs.getBigDecimal("price"), rs.getInt("extra_minutes"), rs.getBigDecimal("extra_amount"),
                rs.getBigDecimal("advance_paid"));
    }

    /** False when the point is too far from the work. True for work that is not theirs, which start refuses. */
    public boolean isAtPlace(Long requestId, Long workerId, double latitude, double longitude) {
        return jdbcTemplate.queryForList("""
                SELECT 1 FROM work_requests
                WHERE id = ? AND assigned_worker_id = ?
                  AND NOT ST_DWithin(job_location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)
                """, Integer.class, requestId, workerId, longitude, latitude, matching.get().startRadiusMeters()).isEmpty();
    }

    /** True while the worker of this user's booking could come and start, which is when the location is shared. */
    public boolean isOnTheWay(Long requestId, Long userId, UserRole role) {
        String side = role == UserRole.WORKER ? "r.assigned_worker_id" : "r.customer_id";
        return !jdbcTemplate.queryForList(
                "SELECT 1 FROM work_requests r WHERE r.id = ? AND " + side + " = ? AND " + CAN_START,
                Integer.class, requestId, userId).isEmpty();
    }

    /** Starts the booked time. Empty when it is too early, already started or not theirs. */
    public Optional<Booking> start(Long requestId, Long workerId) {
        Optional<Booking> booking = jdbcTemplate.query("""
                UPDATE work_requests r SET work_started_at = NOW()
                WHERE r.id = ? AND r.assigned_worker_id = ? AND %s
                RETURNING r.status AS old_status, %s
                """.formatted(CAN_START, BOOKING_COLUMNS), BOOKING, requestId, workerId).stream().findFirst();
        if (booking.isPresent()) {
            log(requestId, "CONFIRMED", "WORK_STARTED", workerId);
        }
        return booking;
    }

    /** One side says the work is done. Empty when it has not started, is not theirs or someone said it already. */
    public Optional<Booking> submitCompletion(Long requestId, Long userId) {
        Optional<Booking> booking = markSubmitted("""
                SET completion_submitted_at = NOW(), completion_submitted_by = ?
                WHERE r.id = ? AND ? IN (r.customer_id, r.assigned_worker_id) AND r.status = 'CONFIRMED'
                  AND (r.start_at <= NOW() OR r.work_started_at IS NOT NULL) AND r.completion_submitted_by IS NULL
                  AND r.disputed_at IS NULL
                """, requestId, userId, "CONFIRMED", "COMPLETION_SUBMITTED");
        if (booking.isPresent()) {
            chargeExtraTime(requestId);
        }
        return booking;
    }

    /** Each minute beyond the booked and the free time costs a part of the hourly price plus the fee. */
    private void chargeExtraTime(Long requestId) {
        jdbcTemplate.update("""
                UPDATE work_requests r
                SET extra_minutes = t.minutes, extra_amount = ROUND(t.minutes * (r.offer_amount / t.hours + ?) / 60)
                FROM (SELECT id, EXTRACT(EPOCH FROM end_at - start_at) / 3600 AS hours,
                             GREATEST(0, FLOOR(EXTRACT(EPOCH FROM
                                 (completion_submitted_at - work_started_at) - (end_at - start_at)) / 60) - ?)::int AS minutes
                      FROM work_requests WHERE id = ? AND work_started_at IS NOT NULL) t
                WHERE r.id = t.id
                """, matching.get().extraHourlyFee(), matching.get().extraFreeMinutes(), requestId);
    }

    /** The other side says the work is not done yet, so both can submit it again later. An admin may need what was refused. */
    public Optional<Booking> rejectCompletion(Long requestId, Long userId) {
        return markSubmitted("""
                SET rejected_submitted_at = completion_submitted_at, rejected_submitted_by = completion_submitted_by,
                    rejected_extra_minutes = extra_minutes, rejected_extra_amount = extra_amount,
                    completion_submitted_at = NULL, completion_submitted_by = NULL, extra_minutes = NULL, extra_amount = NULL
                WHERE r.completion_submitted_by <> ? AND r.disputed_at IS NULL
                  AND r.id = ? AND ? IN (r.customer_id, r.assigned_worker_id) AND r.status = 'CONFIRMED'
                """, requestId, userId, "COMPLETION_SUBMITTED", "CONFIRMED");
    }

    private Optional<Booking> markSubmitted(String change, Long requestId, Long actorId, String from, String to) {
        Optional<Booking> booking = jdbcTemplate.query(
                "UPDATE work_requests r " + change + " RETURNING r.status AS old_status, " + BOOKING_COLUMNS,
                BOOKING, actorId, requestId, actorId).stream().findFirst();
        if (booking.isPresent()) {
            log(requestId, from, to, actorId);
        }
        return booking;
    }

    /** A step that does not change the status. */
    private void log(Long requestId, String from, String to, Long actorId) {
        jdbcTemplate.update(
                "INSERT INTO work_request_history (request_id, from_status, to_status, actor_id) VALUES (?, ?, ?, ?)",
                requestId, from, to, actorId);
    }

    /** Ends the work and frees the rest of the booked time. Empty unless the other side has said that it is done. */
    public Optional<Booking> complete(Long requestId, Long userId) {
        Optional<Booking> booking = jdbcTemplate.query("SELECT r.status AS old_status, " + BOOKING_COLUMNS + """
                 FROM work_requests r
                WHERE r.id = ? AND ? IN (r.customer_id, r.assigned_worker_id) AND r.status = 'CONFIRMED'
                  AND r.completion_submitted_by <> ? AND r.disputed_at IS NULL
                FOR NO KEY UPDATE
                """, BOOKING, requestId, userId, userId).stream().findFirst();
        booking.ifPresent(found -> markCompleted(requestId, userId));
        return booking;
    }

    /** Work that one side called done long ago, without an answer from the other side. */
    public List<Long> findUnansweredCompletions() {
        return jdbcTemplate.queryForList(
                "SELECT r.id FROM work_requests r WHERE " + COMPLETION_UNANSWERED + " ORDER BY r.id LIMIT 100",
                Long.class, matching.get().completionReplyHours());
    }

    /** Ends the work without the other side. Empty when they have answered in the meantime. */
    public Optional<Booking> completeUnanswered(Long requestId) {
        Optional<Booking> booking = jdbcTemplate.query("SELECT r.status AS old_status, " + BOOKING_COLUMNS
                        + " FROM work_requests r WHERE " + COMPLETION_UNANSWERED + " AND r.id = ? FOR NO KEY UPDATE",
                BOOKING, matching.get().completionReplyHours(), requestId).stream().findFirst();
        booking.ifPresent(found -> markCompleted(requestId, null));
        return booking;
    }

    /** Stops everything else around this work until an admin decides. Empty when there is nothing to decide or not theirs. */
    public Optional<Booking> dispute(Long requestId, Long userId) {
        return jdbcTemplate.query("""
                UPDATE work_requests r SET disputed_at = NOW()
                WHERE r.id = ? AND ? IN (r.customer_id, r.assigned_worker_id) AND %s
                RETURNING r.status AS old_status, %s
                """.formatted(CAN_DISPUTE, BOOKING_COLUMNS), BOOKING, requestId, userId).stream().findFirst();
    }

    /** Work that an admin decides about. Empty when that has happened already. */
    public Optional<Booking> lockDisputed(Long requestId) {
        return jdbcTemplate.query("SELECT r.status AS old_status, " + BOOKING_COLUMNS
                        + " FROM work_requests r WHERE r.id = ? AND r.status = 'CONFIRMED' AND r.disputed_at IS NOT NULL FOR NO KEY UPDATE",
                BOOKING, requestId).stream().findFirst();
    }

    /** With the end and the extra time that one side last submitted, also when the other side refused them. */
    public void completeDisputed(Long requestId, Long adminId, boolean chargeExtra) {
        jdbcTemplate.update("""
                UPDATE work_requests r
                SET completion_submitted_at = COALESCE(completion_submitted_at, rejected_submitted_at),
                    completion_submitted_by = COALESCE(completion_submitted_by, rejected_submitted_by),
                    extra_minutes = CASE WHEN ? THEN %s END, extra_amount = CASE WHEN ? THEN %s END
                WHERE r.id = ?
                """.formatted(submitted("minutes"), submitted("amount")), chargeExtra, chargeExtra, requestId);
        markCompleted(requestId, adminId);
    }

    /** The extra "minutes" or "amount" that were submitted last. */
    static String submitted(String what) {
        return "CASE WHEN r.completion_submitted_at IS NULL THEN r.rejected_extra_%1$s ELSE r.extra_%1$s END".formatted(what);
    }

    /** @param faultId the side that is to blame, it counts like their cancellation */
    public void cancelDisputed(Long requestId, Long faultId) {
        endConfirmed(requestId, faultId);
        saveCancelReason(requestId, ADMIN_DISPUTE, null);
    }

    /** @param actorId null when nobody answered */
    private void markCompleted(Long requestId, Long actorId) {
        changeStatus(requestId, "CONFIRMED", "COMPLETED", actorId);
        jdbcTemplate.update("UPDATE work_requests SET completed_at = NOW() WHERE id = ?", requestId);
        jdbcTemplate.update("UPDATE worker_reservations SET status = 'RELEASED' WHERE request_id = ?", requestId);
    }

    private Optional<Booking> lockOwn(Long requestId, Long customerId, String condition) {
        return jdbcTemplate.query("SELECT r.status AS old_status, " + BOOKING_COLUMNS
                        + " FROM work_requests r WHERE r.id = ? AND r.customer_id = ? AND " + condition + " FOR NO KEY UPDATE",
                BOOKING, requestId, customerId).stream().findFirst();
    }

    /** A worker who has not opened the app for long would otherwise come back online at an old location. */
    public void takeAbsentWorkersOffline() {
        jdbcTemplate.update("""
                UPDATE worker_profiles SET is_online = FALSE, live_location = NULL
                WHERE is_online AND last_seen_at < NOW() - make_interval(mins => ?)
                """, matching.get().autoOfflineMinutes());
    }

    public void expireDispatches() {
        jdbcTemplate.update(
                "UPDATE work_request_dispatches SET status = 'EXPIRED' WHERE status = 'PENDING' AND expires_at <= NOW()"
        );
    }

    /** Ends every search, unanswered booking and hold whose time is over, and returns them. */
    public List<Booking> expireOverdue() {
        return jdbcTemplate.query("""
                WITH overdue AS (
                    SELECT id, status FROM work_requests
                    WHERE (status IN ('OPEN', 'REQUESTED') AND search_expires_at <= NOW())
                       OR (status IN ('HELD', 'AWAITING_PAYMENT') AND hold_expires_at <= NOW())
                    ORDER BY id
                    FOR NO KEY UPDATE
                ), expired AS (
                    UPDATE work_requests r SET status = 'EXPIRED'
                    FROM overdue o WHERE r.id = o.id
                    RETURNING o.status AS old_status, %s
                ), released AS (
                    UPDATE worker_reservations SET status = 'RELEASED'
                    WHERE status = 'HOLD' AND request_id IN (SELECT id FROM overdue)
                ), closed AS (
                    UPDATE work_request_dispatches SET status = 'CLOSED'
                    WHERE status = 'PENDING' AND request_id IN (SELECT id FROM overdue)
                ), logged AS (
                    INSERT INTO work_request_history (request_id, from_status, to_status)
                    SELECT id, status, 'EXPIRED' FROM overdue
                )
                SELECT * FROM expired
                """.formatted(BOOKING_COLUMNS), BOOKING);
    }

    public String findArea(Long requestId) {
        return jdbcTemplate.queryForObject("SELECT job_area FROM work_requests WHERE id = ?", String.class, requestId);
    }

    public Long findCustomer(Long requestId) {
        return jdbcTemplate.queryForObject(
                "SELECT customer_id FROM work_requests WHERE id = ?", Long.class, requestId);
    }

    private void changeStatus(Long requestId, String from, String to, Long actorId) {
        jdbcTemplate.update("""
                WITH changed AS (
                    UPDATE work_requests SET status = ? WHERE id = ? AND status = ? RETURNING id
                )
                INSERT INTO work_request_history (request_id, from_status, to_status, actor_id)
                SELECT id, ?, ?, ? FROM changed
                """, to, requestId, from, from, to, actorId);
    }
}
