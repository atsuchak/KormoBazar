package com.kormobazar.repository;

import com.kormobazar.config.MatchingSettings;
import com.kormobazar.dto.GigRequest;
import com.kormobazar.dto.GigRequest.PriceUnit;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import com.kormobazar.dto.UpdateWorkerRequest;
import com.kormobazar.dto.WorkerResponses.ApplicationItem;
import com.kormobazar.dto.WorkerResponses.BookingDetails;
import com.kormobazar.dto.WorkerResponses.Category;
import com.kormobazar.dto.WorkerResponses.Gig;
import com.kormobazar.dto.WorkerResponses.IncomingRequest;
import com.kormobazar.dto.WorkerResponses.JobItem;
import com.kormobazar.dto.WorkerResponses.MapJob;
import com.kormobazar.dto.WorkerResponses.Overview;
import com.kormobazar.dto.WorkerResponses.StartPlace;
import com.kormobazar.dto.WorkerResponses.WorkDetails;
import com.kormobazar.dto.WorkerResponses.WorkItem;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Queries behind the worker app: presence, profile, own work, job posts and applications. */
@Repository
public class WorkerRepository {

    /** Application a ended because the worker cancelled the booking, so the worker may apply again. A no-show may not. */
    private static final String WITHDRAWN = """
            (a.status = 'REJECTED' AND EXISTS (
                SELECT 1 FROM work_requests b JOIN work_request_history h ON h.request_id = b.id
                WHERE b.job_post_id = a.job_post_id AND b.assigned_worker_id = a.worker_id
                  AND h.to_status = 'CANCELLED' AND h.actor_id = a.worker_id AND h.created_at >= a.created_at
                  AND h.cancel_reason IS DISTINCT FROM '%s'))
            """.formatted(WorkRequestRepository.ADMIN_DISPUTE);

    /** The booking of application a was cancelled by someone else since the worker applied. */
    private static final String BOOKING_LOST = "(NOT " + WITHDRAWN + """
             AND a.status = 'REJECTED' AND EXISTS (
                SELECT 1 FROM work_requests b JOIN work_request_history h ON h.request_id = b.id
                WHERE b.job_post_id = a.job_post_id AND b.assigned_worker_id = a.worker_id
                  AND h.to_status = 'CANCELLED' AND h.created_at >= a.created_at))
            """;

    /**
     * A cancelled booking that the worker sees as past work. Not one that was never paid, since the worker did not
     * hear of it, and not one that is still shown as a withdrawn application.
     */
    private static final String CANCELLED_WORK = """
            (r.status = 'CANCELLED'
             AND NOT (r.auto_accepted AND EXISTS (SELECT 1 FROM work_request_history h WHERE h.request_id = r.id
                                                  AND h.from_status = 'AWAITING_PAYMENT' AND h.to_status = 'CANCELLED'))
             AND NOT EXISTS (SELECT 1 FROM job_applications a
                             WHERE a.job_post_id = r.job_post_id AND a.worker_id = r.assigned_worker_id AND """
            + WITHDRAWN + "))";

    /** Post j takes workers now. */
    private static final String POST_OPEN =
            "(j.status IN ('OPEN', 'PARTIALLY_FILLED') AND j.start_at > NOW() AND j.hidden_at IS NULL)";

    /** The worker, given as an SQL expression, has an application for post j that meets the condition. */
    private static String hasApplication(String worker, String condition) {
        return "EXISTS (SELECT 1 FROM job_applications a WHERE a.job_post_id = j.id AND a.worker_id = " + worker
                + " AND " + condition + ")";
    }

    private static final String WORK_ITEM_SQL = """
            SELECT r.id, r.status, r.note, r.offer_amount, r.job_area, r.start_at, r.end_at,
                   c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon,
                   CASE WHEN r.status = 'CONFIRMED' THEN r.job_address END AS job_address,
                   CASE WHEN r.status IN ('CONFIRMED', 'COMPLETED') THEN u.full_name END AS customer_name,
                   CASE WHEN r.status = 'CONFIRMED' THEN u.phone END AS customer_phone,
                   CASE WHEN r.status IN ('HELD', 'AWAITING_PAYMENT') THEN CEIL(EXTRACT(EPOCH FROM r.hold_expires_at - NOW()))::int END AS hold_seconds,
                   CASE r.completion_submitted_by WHEN r.customer_id THEN 'CUSTOMER' WHEN r.assigned_worker_id THEN 'WORKER' END AS completion_by,
                   (""" + WorkRequestRepository.CAN_CANCEL + """
                   ) AS cancellable,
                   (""" + WorkRequestRepository.CAN_START + """
                   ) AS startable, r.work_started_at,
                   (""" + WorkRequestRepository.HELP.formatted("worker") + """
                   ) AS help,
                   ST_Y(r.job_location::geometry) AS job_lat, ST_X(r.job_location::geometry) AS job_lng,
                   (SELECT p.title FROM job_posts p WHERE p.id = r.job_post_id) AS job_title,
                   """ + WorkRequestRepository.CANCELLED_BY + ",\n" + WorkRequestRepository.BILL_COLUMNS + "\n" + """
            FROM work_requests r
            JOIN categories c ON c.id = r.category_id
            JOIN users u ON u.id = r.customer_id
            WHERE r.assigned_worker_id = ?
              AND (r.status IN ('CONFIRMED', 'COMPLETED')
                OR (r.status = 'REQUESTED' AND r.search_expires_at > NOW())
                OR (r.status IN ('HELD', 'AWAITING_PAYMENT') AND r.hold_expires_at > NOW())
                OR """ + CANCELLED_WORK + ")\n";

    private static final RowMapper<JobItem> JOB_ITEM = (rs, rowNum) -> new JobItem(
            rs.getLong("id"),
            rs.getString("title"),
            rs.getString("description"),
            category(rs),
            rs.getBigDecimal("wage"),
            rs.getInt("workers_needed"),
            rs.getString("job_area"),
            rs.getObject("distance_km", Double.class),
            time(rs, "start_at"),
            time(rs, "end_at"),
            rs.getBoolean("applied"),
            rs.getString("customer_image_url"),
            rs.getBoolean("withdrawn")
    );

    private static final String GIG_SQL = """
            SELECT s.id, s.title, s.description, s.base_price, s.price_unit, s.availability_status, s.hidden_reason,
                   c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon
            FROM service_offerings s
            JOIN categories c ON c.id = s.category_id
            WHERE s.provider_id = ?
            """;

    private static final RowMapper<Gig> GIG = (rs, rowNum) -> new Gig(
            rs.getLong("id"),
            category(rs),
            rs.getString("title"),
            rs.getString("description"),
            rs.getBigDecimal("base_price"),
            PriceUnit.valueOf(rs.getString("price_unit")),
            "AVAILABLE".equals(rs.getString("availability_status")),
            rs.getString("hidden_reason")
    );

    private final JdbcTemplate jdbcTemplate;
    private final MatchingSettings matching;

    public WorkerRepository(JdbcTemplate jdbcTemplate, MatchingSettings matching) {
        this.jdbcTemplate = jdbcTemplate;
        this.matching = matching;
    }

    private WorkItem workItem(ResultSet rs, int rowNum) throws SQLException {
        return new WorkItem(
                rs.getLong("id"),
                rs.getString("status"),
                category(rs),
                rs.getString("note"),
                rs.getBigDecimal("offer_amount"),
                rs.getString("job_area"),
                rs.getString("job_address"),
                rs.getString("customer_name"),
                rs.getString("customer_phone"),
                time(rs, "start_at"),
                time(rs, "end_at"),
                rs.getObject("hold_seconds", Integer.class),
                rs.getString("completion_by"),
                rs.getBoolean("cancellable"),
                !rs.getBoolean("startable") ? null : new StartPlace(
                        rs.getDouble("job_lat"), rs.getDouble("job_lng"), matching.get().startRadiusMeters()),
                time(rs, "work_started_at"),
                WorkRequestRepository.bill(rs),
                rs.getString("help"),
                rs.getString("cancelled_by"),
                rs.getString("job_title")
        );
    }

    public boolean isOnline(Long workerId) {
        return !jdbcTemplate.queryForList(
                "SELECT 1 FROM worker_profiles WHERE user_id = ? AND is_online", Integer.class, workerId
        ).isEmpty();
    }

    public boolean hasSkills(Long workerId) {
        return !jdbcTemplate.queryForList(
                "SELECT 1 FROM worker_skills WHERE worker_id = ? LIMIT 1", Integer.class, workerId
        ).isEmpty();
    }

    /** Keeps an online worker reachable. Skips the write when the last one is recent. */
    public void markSeen(Long workerId) {
        jdbcTemplate.update("""
                UPDATE worker_profiles SET last_seen_at = NOW()
                WHERE user_id = ? AND is_online AND last_seen_at < NOW() - INTERVAL '20 seconds'
                """, workerId);
    }

    /** False when there are no coordinates and no saved profile location. */
    public boolean goOnline(Long workerId, Double latitude, Double longitude) {
        return jdbcTemplate.update("""
                UPDATE worker_profiles wp
                SET is_online = TRUE, last_seen_at = NOW(),
                    live_location = COALESCE(ST_SetSRID(ST_MakePoint(?::float8, ?::float8), 4326)::geography, u.location)
                FROM users u
                WHERE u.id = wp.user_id AND wp.user_id = ? AND (?::float8 IS NOT NULL OR u.location IS NOT NULL)
                """, longitude, latitude, workerId, latitude) == 1;
    }

    /** Also forgets where the worker was. */
    public void goOffline(Long workerId) {
        jdbcTemplate.update(
                "UPDATE worker_profiles SET is_online = FALSE, live_location = NULL WHERE user_id = ?", workerId
        );
    }

    public Optional<IncomingRequest> findIncomingRequest(Long workerId) {
        return jdbcTemplate.query("""
                SELECT d.id, d.distance_m, r.note, r.offer_amount, r.job_area, r.start_at, r.end_at,
                       c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon,
                       CEIL(EXTRACT(EPOCH FROM d.expires_at - NOW()))::int AS seconds_left
                FROM work_request_dispatches d
                JOIN work_requests r ON r.id = d.request_id
                JOIN categories c ON c.id = r.category_id
                WHERE d.worker_id = ? AND d.status = 'PENDING' AND d.expires_at > NOW()
                """,
                (rs, rowNum) -> new IncomingRequest(
                        rs.getLong("id"),
                        category(rs),
                        rs.getString("note"),
                        rs.getBigDecimal("offer_amount"),
                        rs.getString("job_area"),
                        rs.getDouble("distance_m") / 1000,
                        time(rs, "start_at"),
                        time(rs, "end_at"),
                        rs.getInt("seconds_left"),
                        matching.get().responseWindowSeconds()
                ),
                workerId
        ).stream().findFirst();
    }

    /** Work waiting for the customer first, then the next confirmed work. Unanswered bookings are not work yet. */
    public Optional<WorkItem> findCurrentWork(Long workerId) {
        return jdbcTemplate.query(
                WORK_ITEM_SQL + " AND r.status NOT IN ('REQUESTED', 'COMPLETED', 'CANCELLED') AND r.end_at > NOW() ORDER BY (r.status = 'CONFIRMED'), r.start_at LIMIT 1",
                this::workItem, workerId
        ).stream().findFirst();
    }

    public List<WorkItem> findWork(Long workerId, int limit) {
        return jdbcTemplate.query(
                WORK_ITEM_SQL + " ORDER BY (r.status = 'REQUESTED') DESC, (r.status IN ('COMPLETED', 'CANCELLED')), (r.status = 'CONFIRMED'), r.start_at DESC LIMIT ?",
                this::workItem, workerId, limit
        );
    }

    /** One booking with its customer. The point is rounded to about 500 m until the booking is confirmed. */
    public Optional<BookingDetails> findBooking(Long workerId, Long requestId) {
        return jdbcTemplate.query(WORK_ITEM_SQL + " AND r.id = ?", this::workItem, workerId, requestId).stream().findFirst()
                .map(work -> jdbcTemplate.queryForObject("""
                        SELECT u.full_name, u.profile_image_url, p.exact, ST_Y(p.point) AS lat, ST_X(p.point) AS lng,
                               ST_Distance(COALESCE(wp.live_location, w.location), p.point::geography) / 1000 AS distance_km,
                               (SELECT ROUND(AVG(v.rating), 1) FROM reviews v WHERE v.reviewee_id = u.id AND v.hidden_at IS NULL) AS average_rating,
                               (SELECT COUNT(*) FROM reviews v WHERE v.reviewee_id = u.id AND v.hidden_at IS NULL) AS total_reviews
                        FROM work_requests r
                        JOIN users u ON u.id = r.customer_id
                        JOIN users w ON w.id = r.assigned_worker_id
                        LEFT JOIN worker_profiles wp ON wp.user_id = w.id
                        CROSS JOIN LATERAL (
                            SELECT r.status = 'CONFIRMED' AS exact,
                                   CASE WHEN r.status = 'CONFIRMED' THEN r.job_location::geometry
                                        ELSE ST_SnapToGrid(r.job_location::geometry, 0.005) END AS point) p
                        WHERE r.id = ?
                        """,
                        (rs, rowNum) -> new BookingDetails(
                                work,
                                rs.getString("full_name"),
                                rs.getString("profile_image_url"),
                                rs.getDouble("average_rating"),
                                rs.getInt("total_reviews"),
                                rs.getDouble("lat"),
                                rs.getDouble("lng"),
                                rs.getBoolean("exact"),
                                rs.getObject("distance_km", Double.class)
                        ),
                        requestId));
    }

    public List<Category> findLaborCategories() {
        return jdbcTemplate.query(
                "SELECT id AS category_id, name AS category_name, name_bn AS category_name_bn, icon AS category_icon"
                        + " FROM categories WHERE domain = 'LABOR' AND is_active ORDER BY id",
                (rs, rowNum) -> category(rs)
        );
    }

    /** Without the kinds of work that are switched off, the worker cannot choose those. */
    public List<Long> findSkillIds(Long workerId) {
        return jdbcTemplate.queryForList(
                """
                SELECT s.category_id FROM worker_skills s JOIN categories c ON c.id = s.category_id
                WHERE s.worker_id = ? AND c.is_active
                """, Long.class, workerId
        );
    }

    public Optional<WorkDetails> findDetails(Long workerId) {
        return jdbcTemplate.query(
                "SELECT expected_daily_wage, experience_years, service_radius_km FROM worker_profiles WHERE user_id = ?",
                (rs, rowNum) -> new WorkDetails(
                        rs.getBigDecimal("expected_daily_wage"),
                        rs.getInt("experience_years"),
                        rs.getBigDecimal("service_radius_km").intValue()
                ),
                workerId
        ).stream().findFirst();
    }

    public void saveDetails(Long workerId, UpdateWorkerRequest request) {
        jdbcTemplate.update("""
                INSERT INTO worker_profiles (user_id, expected_daily_wage, experience_years, service_radius_km)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (user_id) DO UPDATE
                SET expected_daily_wage = EXCLUDED.expected_daily_wage,
                    experience_years = EXCLUDED.experience_years,
                    service_radius_km = EXCLUDED.service_radius_km,
                    updated_at = NOW()
                """, workerId, request.expectedDailyWage(), request.experienceYears(), request.serviceRadiusKm());
    }

    /** Returns how many skills were saved. Unknown categories are left out, and switched off ones stay as they are. */
    public int replaceSkills(Long workerId, Iterable<Long> categoryIds) {
        jdbcTemplate.update("""
                DELETE FROM worker_skills s USING categories c
                WHERE c.id = s.category_id AND c.is_active AND s.worker_id = ?
                """, workerId);
        int saved = 0;
        for (Long categoryId : categoryIds) {
            saved += jdbcTemplate.update("""
                    INSERT INTO worker_skills (worker_id, category_id)
                    SELECT ?, id FROM categories WHERE id = ? AND domain = 'LABOR' AND is_active
                    """, workerId, categoryId);
        }
        return saved;
    }

    /**
     * Upcoming open posts, the worker's own kinds of work first, then nearest. A null category means all.
     *
     * @param hideApplied only posts that the worker can apply to, also again after cancelling, the latest first. For the short list on home.
     */
    public List<JobItem> findJobs(Long workerId, Long categoryId, boolean hideApplied, int limit, int offset) {
        return jdbcTemplate.query("""
                SELECT j.id, j.title, j.description, j.wage, j.workers_needed - %s AS workers_needed, j.job_area,
                       j.start_at, j.end_at, c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon,
                       ST_Distance(COALESCE(wp.live_location, u.location), j.job_location) / 1000 AS distance_km,
                       %s AS applied, %s AS withdrawn,
                       cu.profile_image_url AS customer_image_url
                FROM job_posts j
                JOIN categories c ON c.id = j.category_id
                JOIN users cu ON cu.id = j.customer_id
                JOIN users u ON u.id = ?
                LEFT JOIN worker_profiles wp ON wp.user_id = u.id
                LEFT JOIN worker_skills ws ON ws.worker_id = u.id AND ws.category_id = j.category_id
                WHERE %s
                  AND (?::bigint IS NULL OR c.id = ?::bigint)
                  AND NOT (? AND %s)
                ORDER BY (ws.worker_id IS NULL), CASE WHEN ? THEN j.id END DESC, distance_km NULLS LAST, j.start_at, j.id
                LIMIT ? OFFSET ?
                """.formatted(JobPostRepository.PLACES_TAKEN, hasApplication("u.id", "NOT " + WITHDRAWN),
                        hasApplication("u.id", WITHDRAWN), POST_OPEN, hasApplication("u.id", "NOT " + WITHDRAWN)),
                JOB_ITEM, workerId, categoryId, categoryId, hideApplied, hideApplied, limit, offset
        );
    }

    /** Where the worker went online, or the saved profile location. */
    public Optional<GeoPoint> findLocation(Long workerId) {
        return jdbcTemplate.query("""
                SELECT ST_Y(p.point) AS lat, ST_X(p.point) AS lng
                FROM (SELECT COALESCE(wp.live_location, u.location)::geometry AS point
                      FROM users u LEFT JOIN worker_profiles wp ON wp.user_id = u.id
                      WHERE u.id = ?) p
                WHERE p.point IS NOT NULL
                """,
                (rs, rowNum) -> new GeoPoint(rs.getDouble("lat"), rs.getDouble("lng")),
                workerId
        ).stream().findFirst();
    }

    /** Upcoming open posts around a point, nearest first. Points are rounded to a grid of about 500 m for privacy. */
    public List<MapJob> findJobsNear(Long workerId, GeoPoint center, int radiusKm, int limit) {
        return jdbcTemplate.query("""
                SELECT near.*, ST_Y(near.shown) AS lat, ST_X(near.shown) AS lng,
                       ST_Distance(near.shown::geography, near.center) / 1000 AS distance_km
                FROM (
                    SELECT j.id, j.title, j.description, j.wage, j.workers_needed - %s AS workers_needed, j.job_area,
                           j.start_at, j.end_at, c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon,
                           ST_SnapToGrid(j.job_location::geometry, 0.005) AS shown, me.center,
                           %s AS applied, %s AS withdrawn,
                           cu.profile_image_url AS customer_image_url
                    FROM job_posts j
                    JOIN categories c ON c.id = j.category_id
                    JOIN users cu ON cu.id = j.customer_id
                    CROSS JOIN (SELECT ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography AS center) me
                    WHERE %s
                      AND ST_DWithin(j.job_location, me.center, ?)
                ) near
                ORDER BY distance_km, near.id
                LIMIT ?
                """.formatted(JobPostRepository.PLACES_TAKEN, hasApplication("?", "NOT " + WITHDRAWN),
                        hasApplication("?", WITHDRAWN), POST_OPEN),
                (rs, rowNum) -> new MapJob(JOB_ITEM.mapRow(rs, rowNum), rs.getDouble("lat"), rs.getDouble("lng")),
                workerId, workerId, center.longitude(), center.latitude(), radiusKm * 1000, limit
        );
    }

    public Overview findOverview(Long workerId) {
        return jdbcTemplate.queryForObject("""
                SELECT (SELECT COUNT(*) FROM work_requests
                        WHERE assigned_worker_id = u.id AND status = 'CONFIRMED' AND end_at > NOW()) AS upcoming_work,
                       (SELECT COUNT(*) FROM job_applications a JOIN job_posts j ON j.id = a.job_post_id
                        WHERE a.worker_id = u.id AND a.status = 'PENDING' AND j.start_at > NOW()) AS pending_applications,
                       (SELECT COUNT(*) FROM service_offerings
                        WHERE provider_id = u.id AND availability_status = 'AVAILABLE' AND hidden_at IS NULL) AS active_gigs
                FROM users u WHERE u.id = ?
                """,
                (rs, rowNum) -> new Overview(
                        rs.getInt("upcoming_work"), rs.getInt("pending_applications"), rs.getInt("active_gigs")),
                workerId
        );
    }

    /** Newest first. shortcut: shows the latest 100 gigs, add paging if a worker ever needs more. */
    public List<Gig> findGigs(Long workerId) {
        return jdbcTemplate.query(GIG_SQL + " ORDER BY s.created_at DESC, s.id DESC LIMIT 100", GIG, workerId);
    }

    /** The ones customers can book, newest first. */
    public List<Gig> findPublicGigs(Long workerId) {
        return jdbcTemplate.query(GIG_SQL + """
                 AND s.availability_status = 'AVAILABLE' AND s.hidden_at IS NULL AND c.is_active
                ORDER BY s.created_at DESC, s.id DESC LIMIT 100
                """, GIG, workerId);
    }

    public Optional<Gig> findGig(Long workerId, Long gigId) {
        return jdbcTemplate.query(GIG_SQL + " AND s.id = ?", GIG, workerId, gigId).stream().findFirst();
    }

    /** Empty when the category is not an active labor category. */
    public Optional<Long> createGig(Long workerId, GigRequest gig) {
        return jdbcTemplate.queryForList("""
                INSERT INTO service_offerings
                    (provider_id, category_id, title, description, base_price, price_unit, availability_status)
                SELECT ?, id, ?, ?, ?, ?, ? FROM categories WHERE id = ? AND domain = 'LABOR' AND is_active
                RETURNING id
                """, Long.class,
                workerId, gig.title().trim(), gig.description(), gig.price(), gig.priceUnit().name(),
                gigStatus(gig), gig.categoryId()
        ).stream().findFirst();
    }

    /** False when the gig is not this worker's or for an unknown category. A gig keeps the category it has. */
    public boolean updateGig(Long workerId, Long gigId, GigRequest gig) {
        return jdbcTemplate.update("""
                UPDATE service_offerings s
                SET category_id = c.id, title = ?, description = ?, base_price = ?, price_unit = ?, availability_status = ?
                FROM categories c
                WHERE s.id = ? AND s.provider_id = ? AND c.id = ? AND c.domain = 'LABOR'
                  AND (c.is_active OR c.id = s.category_id)
                """,
                gig.title().trim(), gig.description(), gig.price(), gig.priceUnit().name(), gigStatus(gig),
                gigId, workerId, gig.categoryId()
        ) == 1;
    }

    /** False when the gig is not this worker's. */
    public boolean deleteGig(Long workerId, Long gigId) {
        return jdbcTemplate.update(
                "DELETE FROM service_offerings WHERE id = ? AND provider_id = ?", gigId, workerId) == 1;
    }

    private static String gigStatus(GigRequest gig) {
        return gig.active() ? "AVAILABLE" : "UNAVAILABLE";
    }

    /** The customer of an open post, or empty when it is closed. */
    public Optional<Long> findOpenJobCustomer(Long jobId) {
        return jdbcTemplate.queryForList("""
                SELECT customer_id FROM job_posts
                WHERE id = ? AND status IN ('OPEN', 'PARTIALLY_FILLED') AND start_at > NOW() AND hidden_at IS NULL
                FOR SHARE
                """, Long.class, jobId).stream().findFirst();
    }

    /** False when the worker had already applied. After a cancelled booking the same application starts again. */
    public boolean apply(Long workerId, Long jobId) {
        return jdbcTemplate.update(
                """
                INSERT INTO job_applications AS a (job_post_id, worker_id) VALUES (?, ?)
                ON CONFLICT (job_post_id, worker_id) DO UPDATE SET status = 'PENDING', created_at = NOW() WHERE %s
                """.formatted(WITHDRAWN), jobId, workerId) == 1;
    }

    public List<ApplicationItem> findApplications(Long workerId, int limit) {
        return jdbcTemplate.query("""
                SELECT a.id, a.job_post_id, a.status, j.title, j.description, j.wage, j.job_area, j.start_at, j.end_at,
                       cu.profile_image_url AS customer_image_url, %s AS withdrawn, %s AS open,
                       CASE WHEN a.status = 'ACCEPTED' OR %s THEN
                           (SELECT MAX(r.id) FROM work_requests r
                            WHERE r.job_post_id = j.id AND r.assigned_worker_id = a.worker_id) END AS booking_id,
                       c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon
                FROM job_applications a
                JOIN job_posts j ON j.id = a.job_post_id
                JOIN categories c ON c.id = j.category_id
                JOIN users cu ON cu.id = j.customer_id
                WHERE a.worker_id = ?
                ORDER BY a.created_at DESC
                LIMIT ?
                """.formatted(WITHDRAWN, POST_OPEN, BOOKING_LOST),
                (rs, rowNum) -> new ApplicationItem(
                        rs.getLong("id"),
                        rs.getLong("job_post_id"),
                        rs.getString("status"),
                        rs.getString("title"),
                        rs.getString("description"),
                        category(rs),
                        rs.getBigDecimal("wage"),
                        rs.getString("job_area"),
                        time(rs, "start_at"),
                        time(rs, "end_at"),
                        rs.getString("customer_image_url"),
                        rs.getObject("booking_id", Long.class),
                        rs.getBoolean("withdrawn"),
                        rs.getBoolean("open")
                ),
                workerId, limit
        );
    }

    static Category category(ResultSet rs) throws SQLException {
        return new Category(rs.getLong("category_id"), rs.getString("category_name"), rs.getString("category_name_bn"),
                rs.getString("category_icon"));
    }

    static OffsetDateTime time(ResultSet rs, String column) throws SQLException {
        return rs.getObject(column, OffsetDateTime.class);
    }
}
