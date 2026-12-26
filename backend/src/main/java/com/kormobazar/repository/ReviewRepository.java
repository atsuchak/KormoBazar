package com.kormobazar.repository;

import com.kormobazar.dto.ReviewDtos.CreateReview;
import com.kormobazar.dto.ReviewDtos.PendingReview;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Reviews between the customer and the worker of a completed work request. */
@Repository
public class ReviewRepository {

    private final JdbcTemplate jdbcTemplate;

    public ReviewRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** Work the other side says is done, then unrated work of the last week. Older work is not worth asking about. */
    public List<PendingReview> findPending(Long userId) {
        return jdbcTemplate.query("""
                SELECT r.id, u.full_name, u.profile_image_url, r.status = 'COMPLETED' AS completed, %s,
                       c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon
                FROM work_requests r
                JOIN categories c ON c.id = r.category_id
                JOIN users u ON u.id = CASE WHEN r.customer_id = ? THEN r.assigned_worker_id ELSE r.customer_id END
                WHERE (r.customer_id = ? OR r.assigned_worker_id = ?)
                  AND ((r.status = 'CONFIRMED' AND r.completion_submitted_by <> ? AND r.disputed_at IS NULL)
                    OR (r.status = 'COMPLETED' AND r.completed_at > NOW() - INTERVAL '7 days' AND u.is_active
                      AND NOT EXISTS (SELECT 1 FROM reviews v WHERE v.request_id = r.id AND v.reviewer_id = ?)))
                ORDER BY completed, r.completed_at DESC
                LIMIT 10
                """.formatted(WorkRequestRepository.BILL_COLUMNS),
                (rs, rowNum) -> new PendingReview(
                        rs.getLong("id"),
                        WorkerRepository.category(rs),
                        rs.getString("full_name"),
                        rs.getString("profile_image_url"),
                        rs.getBoolean("completed"),
                        WorkRequestRepository.bill(rs)
                ),
                userId, userId, userId, userId, userId
        );
    }

    /** False when the work is not completed, the user was not part of it, or has already rated it. */
    public boolean save(Long userId, CreateReview review, String comment) {
        return jdbcTemplate.update("""
                INSERT INTO reviews (request_id, reviewer_id, reviewee_id, rating, comment)
                SELECT r.id, ?, CASE WHEN r.customer_id = ? THEN r.assigned_worker_id ELSE r.customer_id END, ?, ?
                FROM work_requests r
                WHERE r.id = ? AND r.status = 'COMPLETED' AND (r.customer_id = ? OR r.assigned_worker_id = ?)
                ON CONFLICT DO NOTHING
                """, userId, userId, review.rating(), comment, review.requestId(), userId, userId) == 1;
    }
}
