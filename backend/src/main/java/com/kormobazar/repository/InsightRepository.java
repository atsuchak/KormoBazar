package com.kormobazar.repository;

import com.kormobazar.config.HintProperties;
import com.kormobazar.dto.AdminDtos.Person;
import com.kormobazar.dto.InsightDtos.DayCount;
import com.kormobazar.dto.InsightDtos.DemandArea;
import com.kormobazar.dto.InsightDtos.FailedSearches;
import com.kormobazar.dto.InsightDtos.Hint;
import com.kormobazar.dto.InsightDtos.HintKind;
import com.kormobazar.dto.InsightDtos.NameCount;
import com.kormobazar.dto.InsightDtos.Numbers;
import com.kormobazar.dto.InsightDtos.OpenCases;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.IntStream;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Numbers about the whole marketplace for admins. */
@Repository
public class InsightRepository {

    private static final int LIMIT = 100;
    private static final int MAP_LIMIT = 300;
    /** Degrees, about 2 km in Bangladesh. */
    private static final double SQUARE = 0.02;
    /** An area with fewer customers is not shown, since it would point at single homes. */
    private static final int MIN_CUSTOMERS = 3;

    private final JdbcTemplate jdbcTemplate;

    public InsightRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<OpenCases> findOpenCases() {
        return jdbcTemplate.query("""
                SELECT 'REPORTS' AS kind, COUNT(*) AS cases, MIN(created_at) AS oldest FROM reports WHERE status = 'OPEN'
                UNION ALL SELECT 'DISPUTES', COUNT(*), MIN(created_at) FROM disputes WHERE status = 'OPEN'
                UNION ALL SELECT 'APPEALS', COUNT(*), MIN(created_at) FROM no_show_appeals WHERE status = 'OPEN'
                UNION ALL SELECT 'DAMAGE', COUNT(*), MIN(created_at) FROM rental_damage_claims WHERE status = 'OPEN'
                UNION ALL SELECT 'OWNER_APPEALS', COUNT(*), MIN(created_at) FROM owner_appeals WHERE status = 'OPEN'
                UNION ALL SELECT 'NOT_BACK', COUNT(*), MIN(not_back_reported_at) FROM machine_rentals
                          WHERE status = 'IN_USE' AND not_back_reported_at IS NOT NULL
                UNION ALL SELECT 'PAYMENTS', COUNT(*), MIN(COALESCE(paid_at, created_at)) FROM advance_payments
                          WHERE status = 'NEEDS_REVIEW'
                """,
                (rs, rowNum) -> new OpenCases(
                        rs.getString("kind"), rs.getInt("cases"), rs.getObject("oldest", OffsetDateTime.class)));
    }

    /** @param to not included. @param kept is worked out from the payments */
    public Numbers findNumbers(OffsetDateTime from, OffsetDateTime to, BigDecimal kept) {
        return jdbcTemplate.queryForObject("""
                SELECT (SELECT COUNT(*) FROM users x WHERE x.role IN ('CUSTOMER', 'WORKER')
                                                       AND x.created_at >= p.a AND x.created_at < p.b) AS new_users,
                       (SELECT COUNT(*) FROM work_requests x WHERE x.created_at >= p.a AND x.created_at < p.b) AS requests,
                       (SELECT COUNT(DISTINCT x.request_id) FROM work_request_history x
                        WHERE x.to_status = 'CONFIRMED' AND x.created_at >= p.a AND x.created_at < p.b) AS confirmed,
                       (SELECT COUNT(*) FROM work_requests x WHERE x.status = 'COMPLETED'
                                                               AND x.completed_at >= p.a AND x.completed_at < p.b) AS completed,
                       (SELECT COUNT(DISTINCT x.request_id) FROM work_request_history x
                        WHERE x.to_status = 'CANCELLED' AND x.created_at >= p.a AND x.created_at < p.b) AS cancelled,
                       (SELECT COUNT(*) FROM machine_rentals x WHERE x.created_at >= p.a AND x.created_at < p.b) AS rentals
                FROM (SELECT ?::timestamptz AS a, ?::timestamptz AS b) p
                """,
                (rs, rowNum) -> new Numbers(
                        rs.getInt("new_users"), rs.getInt("requests"), rs.getInt("confirmed"), rs.getInt("completed"),
                        rs.getInt("cancelled"), rs.getInt("rentals"), kept),
                from, to);
    }

    /** Also days on which nothing happened. */
    public List<DayCount> findDays(LocalDate from, LocalDate to) {
        return jdbcTemplate.query("""
                WITH days AS (SELECT d::date AS day FROM generate_series(?::date::timestamp, ?::date::timestamp, INTERVAL '1 day') d),
                requests AS (
                    SELECT (created_at AT TIME ZONE 'Asia/Dhaka')::date AS day, COUNT(*) AS n FROM work_requests
                    WHERE created_at >= ?::date::timestamp AT TIME ZONE 'Asia/Dhaka' GROUP BY 1
                ), completed AS (
                    SELECT (completed_at AT TIME ZONE 'Asia/Dhaka')::date AS day, COUNT(*) AS n FROM work_requests
                    WHERE status = 'COMPLETED' AND completed_at >= ?::date::timestamp AT TIME ZONE 'Asia/Dhaka' GROUP BY 1
                )
                SELECT d.day, COALESCE(r.n, 0) AS requests, COALESCE(c.n, 0) AS completed
                FROM days d LEFT JOIN requests r ON r.day = d.day LEFT JOIN completed c ON c.day = d.day
                ORDER BY d.day
                """,
                (rs, rowNum) -> new DayCount(
                        rs.getObject("day", LocalDate.class), rs.getInt("requests"), rs.getInt("completed")),
                from, to, from, from);
    }

    public List<NameCount> findCategoryCounts(OffsetDateTime from) {
        return jdbcTemplate.query("""
                SELECT c.name, COUNT(*) AS n FROM work_requests r JOIN categories c ON c.id = r.category_id
                WHERE r.created_at >= ?::timestamptz GROUP BY c.id, c.name ORDER BY n DESC, c.name LIMIT 8
                """, (rs, rowNum) -> new NameCount(rs.getString("name"), rs.getInt("n")), from);
    }

    public int countOnline(int presenceSeconds) {
        return jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM worker_profiles p JOIN users u ON u.id = p.user_id
                WHERE p.is_online AND p.last_seen_at > NOW() - make_interval(secs => ?) AND u.is_active AND u.suspended_at IS NULL
                """, Integer.class, presenceSeconds);
    }

    /** Live requests and bookings of one worker. Bookings from a job post are left out, one post can make many of them. */
    public List<DemandArea> findDemand(Long categoryId, OffsetDateTime from, int presenceSeconds) {
        return jdbcTemplate.query("""
                WITH demand AS (
                    SELECT ST_SnapToGrid(r.job_location::geometry, ?::float8) AS square, COUNT(*) AS requests,
                           MODE() WITHIN GROUP (ORDER BY r.job_area) AS area
                    FROM work_requests r
                    WHERE r.kind <> 'JOB' AND r.replaces_id IS NULL AND r.created_at >= ?::timestamptz
                      AND (?::bigint IS NULL OR r.category_id = ?::bigint)
                    GROUP BY 1 HAVING COUNT(DISTINCT r.customer_id) >= ?
                ), people AS (
                    SELECT u.id, u.location, p.live_location,
                           p.is_online AND COALESCE(p.last_seen_at > NOW() - make_interval(secs => ?), FALSE) AS online
                    FROM users u JOIN worker_profiles p ON p.user_id = u.id
                    WHERE u.role = 'WORKER' AND u.is_active AND u.suspended_at IS NULL
                      AND (?::bigint IS NULL OR EXISTS (SELECT 1 FROM worker_skills s
                                                        WHERE s.worker_id = u.id AND s.category_id = ?::bigint))
                ), supply AS (
                    SELECT ST_SnapToGrid(COALESCE(CASE WHEN online THEN live_location END, location)::geometry, ?::float8) AS square,
                           COUNT(*) AS workers, COUNT(*) FILTER (WHERE online) AS online
                    FROM people GROUP BY 1
                )
                SELECT ST_Y(d.square) AS latitude, ST_X(d.square) AS longitude, d.area, d.requests,
                       COALESCE(s.workers, 0) AS workers, COALESCE(s.online, 0) AS online
                FROM demand d LEFT JOIN supply s ON s.square = d.square
                ORDER BY d.requests DESC LIMIT ?
                """,
                (rs, rowNum) -> new DemandArea(
                        rs.getDouble("latitude"), rs.getDouble("longitude"), rs.getString("area"),
                        rs.getInt("requests"), rs.getInt("workers"), rs.getInt("online")),
                SQUARE, from, categoryId, categoryId, MIN_CUSTOMERS, presenceSeconds, categoryId, categoryId, SQUARE, MAP_LIMIT);
    }

    /** Only searches that ended while still searching. A customer who let the offer of a worker run out is not one of them. */
    public List<FailedSearches> findFailedSearches(Long categoryId, OffsetDateTime from) {
        return jdbcTemplate.query("""
                WITH live AS (
                    SELECT r.job_area AS area, c.name AS category, r.created_at,
                           CASE WHEN r.status NOT IN ('EXPIRED', 'CANCELLED') OR h.from_status IS DISTINCT FROM 'OPEN' THEN NULL
                                WHEN r.status = 'CANCELLED' THEN 'CANCELLED'
                                WHEN EXISTS (SELECT 1 FROM work_request_dispatches d WHERE d.request_id = r.id) THEN 'NOT_ACCEPTED'
                                ELSE 'NOBODY' END AS failure
                    FROM work_requests r
                    JOIN categories c ON c.id = r.category_id
                    LEFT JOIN LATERAL (SELECT x.from_status FROM work_request_history x
                                       WHERE x.request_id = r.id AND x.to_status = r.status ORDER BY x.id DESC LIMIT 1) h ON TRUE
                    WHERE r.kind = 'LIVE' AND r.created_at >= ?::timestamptz AND (?::bigint IS NULL OR r.category_id = ?::bigint)
                )
                SELECT area, category, COUNT(*) AS total, COUNT(failure) AS failed,
                       COUNT(*) FILTER (WHERE failure = 'NOBODY') AS nobody_nearby,
                       COUNT(*) FILTER (WHERE failure = 'NOT_ACCEPTED') AS nobody_accepted,
                       COUNT(*) FILTER (WHERE failure = 'CANCELLED') AS customer_cancelled,
                       MODE() WITHIN GROUP (ORDER BY CASE WHEN failure IS NOT NULL THEN
                           EXTRACT(HOUR FROM created_at AT TIME ZONE 'Asia/Dhaka')::int END) AS hour
                FROM live GROUP BY area, category HAVING COUNT(failure) > 0
                ORDER BY failed DESC, area, category LIMIT ?
                """,
                (rs, rowNum) -> new FailedSearches(
                        rs.getString("area"), rs.getString("category"), rs.getInt("total"), rs.getInt("failed"),
                        rs.getInt("nobody_nearby"), rs.getInt("nobody_accepted"), rs.getInt("customer_cancelled"),
                        rs.getInt("hour")),
                from, categoryId, categoryId, LIMIT);
    }

    /** Newest first, without the ones an admin has checked. */
    public List<Hint> findHints(HintProperties limits) {
        return jdbcTemplate.query("""
                WITH gave_up AS (
                    SELECT h.actor_id AS user_id, h.created_at AS at FROM work_request_history h
                    WHERE h.from_status = 'CONFIRMED' AND h.to_status = 'CANCELLED' AND h.actor_id IS NOT NULL
                      AND h.cancel_reason IS DISTINCT FROM 'WORKER_NO_SHOW'
                    UNION ALL
                    SELECT r.assigned_worker_id, h.created_at FROM work_request_history h JOIN work_requests r ON r.id = h.request_id
                    WHERE h.cancel_reason = 'WORKER_NO_SHOW' AND NOT h.excused
                    UNION ALL
                    SELECT h.actor_id, h.created_at FROM machine_rental_history h
                    WHERE h.from_status = 'CONFIRMED' AND h.to_status = 'CANCELLED' AND h.actor_id IS NOT NULL
                      AND COALESCE(h.cancel_reason, '') NOT IN ('OWNER_NO_SHOW', 'RENTER_NO_SHOW')
                    UNION ALL
                    SELECT CASE h.cancel_reason WHEN 'OWNER_NO_SHOW' THEN m.owner_id ELSE r.customer_id END, h.created_at
                    FROM machine_rental_history h JOIN machine_rentals r ON r.id = h.rental_id JOIN machines m ON m.id = r.machine_id
                    WHERE h.cancel_reason IN ('OWNER_NO_SHOW', 'RENTER_NO_SHOW') AND NOT h.excused
                ), stars AS (
                    SELECT LEAST(reviewer_id, reviewee_id) AS a, GREATEST(reviewer_id, reviewee_id) AS b, COUNT(*) AS n,
                           COUNT(*) FILTER (WHERE reviewer_id < reviewee_id) AS from_a, MAX(created_at) AS latest
                    FROM reviews WHERE rating = 5 AND hidden_at IS NULL GROUP BY 1, 2
                ), hints AS (
                    SELECT 'SHARED_BKASH' AS kind, ARRAY_AGG(id ORDER BY id) AS ids, COUNT(*) AS n, NULL::timestamptz AS latest
                    FROM users WHERE is_active AND bkash_number IS NOT NULL GROUP BY bkash_number HAVING COUNT(*) >= ?
                    UNION ALL
                    SELECT 'CANCELLATIONS', ARRAY[user_id], COUNT(*), MAX(at) FROM gave_up
                    WHERE at > NOW() - make_interval(days => ?) GROUP BY user_id HAVING COUNT(*) >= ?
                    UNION ALL
                    SELECT 'MUTUAL_FIVE_STARS', ARRAY[a, b], n, latest FROM stars WHERE LEAST(from_a, n - from_a) >= ?
                ), named AS (
                    SELECT kind || ':' || ARRAY_TO_STRING(ids, ',') || COALESCE(':' || EXTRACT(EPOCH FROM latest), '') AS key, *
                    FROM hints
                )
                SELECT n.*, ARRAY(SELECT u.full_name FROM users u WHERE u.id = ANY (n.ids) ORDER BY ARRAY_POSITION(n.ids, u.id))::text[] AS names
                FROM named n
                WHERE NOT EXISTS (SELECT 1 FROM checked_hints c WHERE c.hint_key = n.key)
                ORDER BY latest DESC NULLS FIRST, key LIMIT ?
                """,
                (rs, rowNum) -> new Hint(
                        rs.getString("key"), HintKind.valueOf(rs.getString("kind")), people(rs), rs.getInt("n"),
                        rs.getObject("latest", OffsetDateTime.class)),
                limits.sharedBkash(), limits.cancellationDays(), limits.cancellations(), limits.mutualFiveStars(), LIMIT);
    }

    /** False when another admin was faster. */
    public boolean checkHint(String key, Long adminId) {
        return jdbcTemplate.update(
                "INSERT INTO checked_hints (hint_key, checked_by) VALUES (?, ?) ON CONFLICT DO NOTHING", key, adminId) == 1;
    }

    private static List<Person> people(ResultSet rs) throws SQLException {
        Long[] ids = (Long[]) rs.getArray("ids").getArray();
        String[] names = (String[]) rs.getArray("names").getArray();
        return IntStream.range(0, ids.length).mapToObj(i -> new Person(ids[i], names[i])).toList();
    }
}
