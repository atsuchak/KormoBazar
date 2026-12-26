package com.kormobazar.repository;

import com.kormobazar.dto.CreateJobRequest;
import com.kormobazar.dto.JobResponses.Applicant;
import com.kormobazar.dto.JobResponses.Job;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** A customer's job posts and the applications to them. */
@Repository
public class JobPostRepository {

    /** Places of post j that a booking has taken. An expired or cancelled booking gives its place back. */
    static final String PLACES_TAKEN = """
            (SELECT COUNT(*) FROM work_requests t
             WHERE t.job_post_id = j.id AND t.status IN ('AWAITING_PAYMENT', 'CONFIRMED', 'COMPLETED'))
            """;

    /** The start has passed with free places. The customer has 12 hours to give a new time, then the post is over. */
    private static final String JOB_SQL = """
            SELECT j.id, j.title, j.description, j.wage, j.workers_needed, j.job_area, j.start_at, j.end_at, j.hidden_reason,
                   CASE WHEN j.status IN ('OPEN', 'PARTIALLY_FILLED') AND j.start_at <= NOW()
                        THEN CASE WHEN j.start_at > NOW() - INTERVAL '12 hours' THEN 'UNFILLED' ELSE 'EXPIRED' END
                        ELSE j.status END AS status,
                   GREATEST(0, j.workers_needed - %s) AS workers_left,
                   (SELECT COUNT(*) FROM job_applications a JOIN users w ON w.id = a.worker_id
                    WHERE a.job_post_id = j.id AND a.status = 'PENDING' AND w.suspended_at IS NULL) AS pending_applications,
                   c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon
            FROM job_posts j
            JOIN categories c ON c.id = j.category_id
            WHERE j.customer_id = ?
            """.formatted(PLACES_TAKEN);

    private static final RowMapper<Job> JOB = (rs, rowNum) -> new Job(
            rs.getLong("id"),
            rs.getString("status"),
            rs.getString("title"),
            rs.getString("description"),
            WorkerRepository.category(rs),
            rs.getBigDecimal("wage"),
            rs.getInt("workers_needed"),
            rs.getInt("workers_left"),
            rs.getString("job_area"),
            WorkerRepository.time(rs, "start_at"),
            WorkerRepository.time(rs, "end_at"),
            rs.getInt("pending_applications"),
            rs.getString("hidden_reason")
    );

    private final JdbcTemplate jdbcTemplate;

    public JobPostRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** Empty when the category is not an active labor category. */
    public Optional<Long> create(Long customerId, CreateJobRequest job) {
        return jdbcTemplate.queryForList("""
                INSERT INTO job_posts (customer_id, category_id, title, description, workers_needed, wage,
                                       job_area, job_address, job_location, start_at, end_at)
                SELECT ?, id, ?, ?, ?, ?, ?, ?, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?, ?
                FROM categories WHERE id = ? AND domain = 'LABOR' AND is_active
                RETURNING id
                """, Long.class,
                customerId, job.title().trim(), job.description(), job.workersNeeded(), job.wage(),
                job.area().trim(), job.address().trim(), job.longitude(), job.latitude(), job.startAt(), job.endAt(),
                job.categoryId()
        ).stream().findFirst();
    }

    public int countCreatedInLastHour(Long customerId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM job_posts WHERE customer_id = ? AND created_at > NOW() - INTERVAL '1 hour'",
                Integer.class, customerId);
    }

    public List<Job> findForCustomer(Long customerId, int limit) {
        return jdbcTemplate.query(JOB_SQL + " ORDER BY j.id DESC LIMIT ?", JOB, customerId, limit);
    }

    public Optional<Job> find(Long customerId, Long jobId) {
        return jdbcTemplate.query(JOB_SQL + " AND j.id = ?", JOB, customerId, jobId).stream().findFirst();
    }

    /** Unanswered first, then the oldest. shortcut: shows 100 applicants, add paging when a post gets more. */
    public List<Applicant> findApplicants(Long jobId) {
        return jdbcTemplate.query("""
                SELECT a.id, a.status, u.id AS worker_id, u.username, u.full_name, u.profile_image_url,
                       COALESCE(wp.experience_years, 0) AS experience_years,
                       ST_Distance(ST_SnapToGrid(u.location::geometry, 0.005)::geography, j.job_location) / 1000
                           AS distance_km,
                       CASE WHEN a.status = 'ACCEPTED' THEN
                           (SELECT MAX(r.id) FROM work_requests r
                            WHERE r.job_post_id = j.id AND r.assigned_worker_id = u.id) END AS booking_id
                FROM job_applications a
                JOIN job_posts j ON j.id = a.job_post_id
                JOIN users u ON u.id = a.worker_id
                LEFT JOIN worker_profiles wp ON wp.user_id = u.id
                WHERE a.job_post_id = ? AND (a.status <> 'PENDING' OR u.suspended_at IS NULL)
                ORDER BY (a.status = 'PENDING') DESC, a.id
                LIMIT 100
                """,
                (rs, rowNum) -> new Applicant(
                        rs.getLong("id"),
                        rs.getString("status"),
                        rs.getLong("worker_id"),
                        rs.getString("username"),
                        rs.getString("full_name"),
                        rs.getString("profile_image_url"),
                        rs.getInt("experience_years"),
                        rs.getObject("distance_km", Double.class),
                        rs.getObject("booking_id", Long.class)
                ),
                jobId
        );
    }

    /** Locks the post, so two answers at once cannot take the same last place. */
    public void lock(Long jobId) {
        jdbcTemplate.queryForList("SELECT id FROM job_posts WHERE id = ? FOR UPDATE", Long.class, jobId);
    }

    /** Returns the worker, or empty when the application was already answered. */
    public Optional<Long> answer(Long jobId, Long applicationId, String status) {
        return jdbcTemplate.queryForList("""
                UPDATE job_applications SET status = ?
                WHERE id = ? AND job_post_id = ? AND status = 'PENDING'
                RETURNING worker_id
                """, Long.class, status, applicationId, jobId).stream().findFirst();
    }

    /** The work stays equally long. Bookings that were already made keep their own time. */
    public void reschedule(Long jobId, OffsetDateTime startAt) {
        jdbcTemplate.update(
                "UPDATE job_posts SET start_at = ?, end_at = ?::timestamptz + (end_at - start_at) WHERE id = ?",
                startAt, startAt, jobId);
    }

    public List<Long> findPendingWorkers(Long jobId) {
        return jdbcTemplate.queryForList(
                "SELECT worker_id FROM job_applications WHERE job_post_id = ? AND status = 'PENDING'", Long.class, jobId);
    }

    /** Turns away everyone who still waits and returns them. */
    public List<Long> close(Long jobId) {
        jdbcTemplate.update("UPDATE job_posts SET status = 'CANCELLED' WHERE id = ?", jobId);
        return jdbcTemplate.queryForList("""
                UPDATE job_applications SET status = 'REJECTED' WHERE job_post_id = ? AND status = 'PENDING'
                RETURNING worker_id
                """, Long.class, jobId);
    }

    /** After a booking of this post ended unpaid: the customer may choose the worker again while the post is open. */
    public void giveBack(Long jobId, Long workerId) {
        lock(jobId);
        jdbcTemplate.update("""
                UPDATE job_applications a
                SET status = CASE WHEN j.status = 'CANCELLED' THEN 'REJECTED' ELSE 'PENDING' END
                FROM job_posts j
                WHERE j.id = a.job_post_id AND a.job_post_id = ? AND a.worker_id = ? AND a.status = 'ACCEPTED'
                """, jobId, workerId);
        updateFilled(jobId);
    }

    /** The booked worker cancelled, so the place is open for others. */
    public void withdraw(Long jobId, Long workerId) {
        lock(jobId);
        jdbcTemplate.update("""
                UPDATE job_applications SET status = 'REJECTED'
                WHERE job_post_id = ? AND worker_id = ? AND status = 'ACCEPTED'
                """, jobId, workerId);
        updateFilled(jobId);
    }

    public void updateFilled(Long jobId) {
        jdbcTemplate.update("""
                UPDATE job_posts j
                SET status = CASE WHEN %1$s >= j.workers_needed THEN 'FILLED'
                                  WHEN %1$s > 0 THEN 'PARTIALLY_FILLED' ELSE 'OPEN' END
                WHERE j.id = ? AND j.status IN ('OPEN', 'PARTIALLY_FILLED', 'FILLED')
                """.formatted(PLACES_TAKEN), jobId);
    }
}
