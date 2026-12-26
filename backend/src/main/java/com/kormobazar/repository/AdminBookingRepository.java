package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Applicant;
import com.kormobazar.dto.AdminDtos.AskedWorker;
import com.kormobazar.dto.AdminDtos.BookingRow;
import com.kormobazar.dto.AdminDtos.BookingType;
import com.kormobazar.dto.AdminDtos.CategoryName;
import com.kormobazar.dto.AdminDtos.JobDetails;
import com.kormobazar.dto.AdminDtos.NextRental;
import com.kormobazar.dto.AdminDtos.OverdueRental;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.PaymentRow;
import com.kormobazar.dto.AdminDtos.PayoutRow;
import com.kormobazar.dto.AdminDtos.Person;
import com.kormobazar.dto.AdminDtos.StatusChange;
import com.kormobazar.dto.AdminDtos.WorkDetails;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Consumer;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Work, job posts and rentals as admins see them. Only reads. */
@Repository
public class AdminBookingRepository {

    /** The only sort columns, so nothing from a request ends up in the SQL. */
    private static final Map<String, String> SORT =
            Map.of("created", "t.created_at", "start", "t.start_at", "amount", "t.amount");

    /** All with the same columns, see {@link BookingRow}. */
    private static final Map<BookingType, String> ROWS = Map.of(
            BookingType.WORK, """
                    SELECT r.id, r.kind, NULL::text AS title, r.category_id, c.name AS category, r.job_area AS area,
                           u.id AS customer_id, u.full_name AS customer_name, w.id AS provider_id, w.full_name AS provider_name,
                           r.status, r.offer_amount AS amount, r.start_at, r.end_at, r.created_at, r.job_post_id
                    FROM work_requests r
                    JOIN categories c ON c.id = r.category_id
                    JOIN users u ON u.id = r.customer_id
                    LEFT JOIN users w ON w.id = r.assigned_worker_id""",
            BookingType.JOBS, """
                    SELECT j.id, NULL::text AS kind, j.title, j.category_id, c.name AS category, j.job_area AS area,
                           u.id AS customer_id, u.full_name AS customer_name, NULL::bigint AS provider_id, NULL::text AS provider_name,
                           CASE WHEN j.status IN ('OPEN', 'PARTIALLY_FILLED') AND j.start_at <= NOW() THEN 'EXPIRED'
                                ELSE j.status END AS status, j.wage AS amount, j.start_at, j.end_at, j.created_at
                    FROM job_posts j
                    JOIN categories c ON c.id = j.category_id
                    JOIN users u ON u.id = j.customer_id""",
            BookingType.RENTALS, """
                    SELECT r.id, NULL::text AS kind, m.name AS title, m.category_id, c.name AS category, NULL::text AS area,
                           u.id AS customer_id, u.full_name AS customer_name, o.id AS provider_id, o.full_name AS provider_name,
                           r.status, r.price AS amount, r.start_at, r.end_at, r.created_at
                    FROM machine_rentals r
                    JOIN machines m ON m.id = r.machine_id
                    JOIN categories c ON c.id = m.category_id
                    JOIN users u ON u.id = r.customer_id
                    JOIN users o ON o.id = m.owner_id""");

    private final JdbcTemplate jdbcTemplate;

    public AdminBookingRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Null filters are left out, an unknown sort column means the newest first.
     *
     * @param query an id or a part of the name of either side
     * @param from first and @param to last day of creation in Bangladesh
     */
    public Page<BookingRow> find(
            BookingType type, String query, String status, String kind, Long categoryId, LocalDate from, LocalDate to,
            String sort, boolean ascending, int limit, int offset) {
        long[] total = {0};
        List<BookingRow> items = jdbcTemplate.query("""
                SELECT t.*, COUNT(*) OVER () AS total %s
                ORDER BY %s %s, t.id DESC LIMIT ? OFFSET ?
                """.formatted(matching(type), SORT.getOrDefault(sort, "t.created_at"), ascending ? "ASC" : "DESC"),
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return row(rs);
                },
                AdminRepository.paged(filters(query, status, kind, categoryId, from, to), limit, offset));
        return new Page<>(items, total[0], limit);
    }

    /** Every row that fits, one after the other. */
    public void forEach(
            BookingType type, String query, String status, String kind, Long categoryId, LocalDate from, LocalDate to,
            Consumer<BookingRow> each) {
        AdminRepository.stream(jdbcTemplate, "SELECT t.* " + matching(type) + " ORDER BY t.id",
                rs -> each.accept(row(rs)), filters(query, status, kind, categoryId, from, to));
    }

    /** Takes {@link #filters}. */
    private static String matching(BookingType type) {
        return """
                FROM (%s) t
                WHERE (t.id::text = ? OR t.customer_name ILIKE ? OR t.provider_name ILIKE ?)
                  AND (?::text IS NULL OR t.status = ?)
                  AND (?::text IS NULL OR t.kind = ?)
                  AND (?::bigint IS NULL OR t.category_id = ?)
                  AND (?::date IS NULL OR t.created_at >= ?::date::timestamp AT TIME ZONE 'Asia/Dhaka')
                  AND (?::date IS NULL OR t.created_at < (?::date + 1)::timestamp AT TIME ZONE 'Asia/Dhaka')
                """.formatted(ROWS.get(type));
    }

    private static Object[] filters(
            String query, String status, String kind, Long categoryId, LocalDate from, LocalDate to) {
        String like = AdminRepository.like(query);
        return new Object[] {
            query.trim(), like, like, status, status, kind, kind, categoryId, categoryId, from, from, to, to};
    }

    public Optional<BookingRow> findRow(BookingType type, Long id) {
        return jdbcTemplate.query("SELECT t.* FROM (" + ROWS.get(type) + ") t WHERE t.id = ?",
                (rs, rowNum) -> row(rs), id).stream().findFirst();
    }

    public WorkDetails findWork(BookingRow row, List<PaymentRow> payments, List<PayoutRow> payouts) {
        return jdbcTemplate.queryForObject("""
                SELECT r.job_address, r.note, r.work_started_at, r.completed_at, r.job_post_id, r.replaces_id,
                       (SELECT n.id FROM work_requests n WHERE n.replaces_id = r.id) AS replaced_by, %s
                FROM work_requests r WHERE r.id = ?
                """.formatted(WorkRequestRepository.BILL_COLUMNS),
                (rs, rowNum) -> new WorkDetails(
                        row,
                        rs.getString("job_address"),
                        rs.getString("note"),
                        time(rs, "work_started_at"),
                        time(rs, "completed_at"),
                        WorkRequestRepository.bill(rs),
                        rs.getObject("job_post_id", Long.class),
                        rs.getObject("replaces_id", Long.class),
                        rs.getObject("replaced_by", Long.class),
                        findTimeline("work_request_history h", "h.request_id", row.id()),
                        findAskedWorkers(row.id()),
                        payments,
                        payouts),
                row.id());
    }

    /** Oldest first. */
    public List<StatusChange> findRentalTimeline(Long rentalId) {
        return findTimeline("machine_rental_history h", "h.rental_id", rentalId);
    }

    /** When the photos of a stage arrived, all of them come together. Null without any. */
    public OffsetDateTime findPhotosAt(Long rentalId, String stage) {
        return jdbcTemplate.queryForObject(
                "SELECT MAX(taken_at) FROM machine_rental_photos WHERE rental_id = ? AND stage = ?",
                OffsetDateTime.class, rentalId, stage);
    }

    /** Reported by the owner first, then the longest overdue. */
    public Page<OverdueRental> findOverdue(int limit, int offset) {
        long[] total = {0};
        List<OverdueRental> items = jdbcTemplate.query("""
                SELECT r.id, m.name, r.customer_id, u.full_name AS customer_name, u.phone, m.owner_id,
                       o.full_name AS owner_name, r.end_at, r.not_back_reported_at,
                       n.id AS next_id, n.customer_id AS next_customer_id, w.full_name AS next_customer_name,
                       n.status AS next_status, n.start_at AS next_start_at, COUNT(*) OVER () AS total
                FROM machine_rentals r
                JOIN machines m ON m.id = r.machine_id
                JOIN users u ON u.id = r.customer_id
                JOIN users o ON o.id = m.owner_id
                LEFT JOIN LATERAL (SELECT * FROM machine_rentals x
                                   WHERE x.machine_id = r.machine_id AND x.status IN ('AWAITING_PAYMENT', 'CONFIRMED')
                                     AND x.end_at > NOW()
                                   ORDER BY x.start_at LIMIT 1) n ON TRUE
                LEFT JOIN users w ON w.id = n.customer_id
                WHERE r.status = 'IN_USE' AND r.end_at < NOW()
                ORDER BY r.not_back_reported_at IS NULL, r.end_at, r.id LIMIT ? OFFSET ?
                """,
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    Long next = rs.getObject("next_id", Long.class);
                    return new OverdueRental(
                            rs.getLong("id"),
                            rs.getString("name"),
                            person(rs, "customer_id", "customer_name"),
                            rs.getString("phone"),
                            person(rs, "owner_id", "owner_name"),
                            time(rs, "end_at"),
                            time(rs, "not_back_reported_at"),
                            next == null ? null : new NextRental(
                                    next, person(rs, "next_customer_id", "next_customer_name"),
                                    rs.getString("next_status"), time(rs, "next_start_at")));
                }, limit, offset);
        return new Page<>(items, total[0], limit);
    }

    /** The full address of the machine. */
    public String findRentalAddress(Long rentalId) {
        return jdbcTemplate.queryForObject(
                "SELECT m.address FROM machine_rentals r JOIN machines m ON m.id = r.machine_id WHERE r.id = ?",
                String.class, rentalId);
    }

    /** shortcut: at most 500 applicants, add paging when a post ever gets more. */
    public JobDetails findJob(BookingRow row) {
        List<Applicant> applicants = jdbcTemplate.query("""
                SELECT w.id, w.full_name, a.status, a.created_at
                FROM job_applications a JOIN users w ON w.id = a.worker_id
                WHERE a.job_post_id = ? ORDER BY a.id LIMIT 500
                """, (rs, rowNum) -> new Applicant(
                        person(rs, "id", "full_name"), rs.getString("status"), time(rs, "created_at")), row.id());
        List<BookingRow> bookings = jdbcTemplate.query(
                "SELECT t.* FROM (" + ROWS.get(BookingType.WORK) + ") t WHERE t.job_post_id = ? ORDER BY t.id",
                (rs, rowNum) -> row(rs), row.id());
        return jdbcTemplate.queryForObject(
                "SELECT COALESCE(job_address, job_area) AS address, description, workers_needed FROM job_posts WHERE id = ?",
                (rs, rowNum) -> new JobDetails(
                        row, rs.getString("address"), rs.getString("description"), rs.getInt("workers_needed"),
                        applicants, bookings),
                row.id());
    }

    /** Also the ones that are switched off, since old bookings still use them. */
    public List<CategoryName> findCategories() {
        return jdbcTemplate.query("SELECT id, name, domain FROM categories WHERE domain IN ('LABOR', 'MACHINERY') ORDER BY name",
                (rs, rowNum) -> new CategoryName(rs.getLong("id"), rs.getString("name"), rs.getString("domain")));
    }

    private List<StatusChange> findTimeline(String table, String column, Long id) {
        return jdbcTemplate.query("""
                SELECT h.from_status, h.to_status, u.id, u.full_name, h.cancel_reason, h.cancel_note, h.created_at
                FROM %s LEFT JOIN users u ON u.id = h.actor_id
                WHERE %s = ? ORDER BY h.id
                """.formatted(table, column),
                (rs, rowNum) -> new StatusChange(
                        rs.getString("from_status"),
                        rs.getString("to_status"),
                        person(rs, "id", "full_name"),
                        rs.getString("cancel_reason"),
                        rs.getString("cancel_note"),
                        time(rs, "created_at")),
                id);
    }

    private List<AskedWorker> findAskedWorkers(Long requestId) {
        return jdbcTemplate.query("""
                SELECT w.id, w.full_name, ROUND(d.distance_m / 1000, 1) AS distance_km, d.status, d.sent_at, d.responded_at
                FROM work_request_dispatches d JOIN users w ON w.id = d.worker_id
                WHERE d.request_id = ? ORDER BY d.id
                """,
                (rs, rowNum) -> new AskedWorker(
                        person(rs, "id", "full_name"),
                        rs.getBigDecimal("distance_km"),
                        rs.getString("status"),
                        time(rs, "sent_at"),
                        time(rs, "responded_at")),
                requestId);
    }

    /** Null when nobody is there. */
    static Person person(ResultSet rs, String id, String name) throws SQLException {
        Long value = rs.getObject(id, Long.class);
        return value == null ? null : new Person(value, rs.getString(name));
    }

    private static OffsetDateTime time(ResultSet rs, String column) throws SQLException {
        return rs.getObject(column, OffsetDateTime.class);
    }

    private static BookingRow row(ResultSet rs) throws SQLException {
        return new BookingRow(
                rs.getLong("id"),
                rs.getString("kind"),
                rs.getString("title"),
                rs.getString("category"),
                rs.getString("area"),
                person(rs, "customer_id", "customer_name"),
                person(rs, "provider_id", "provider_name"),
                rs.getString("status"),
                rs.getBigDecimal("amount"),
                time(rs, "start_at"),
                time(rs, "end_at"),
                time(rs, "created_at"));
    }
}
