package com.kormobazar.repository;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Removes a user. Records that also belong to someone else stay, without anything about this user. */
@Repository
public class AccountRepository {

    /** The other side of finished work sees this instead of the name. */
    public static final String DELETED_NAME = "মুছে ফেলা অ্যাকাউন্ট";

    /** The worker's record of done work, or the record of a payment. */
    private static final String KEPT = """
            (r.status = 'COMPLETED' OR EXISTS (SELECT 1 FROM advance_payments a WHERE a.request_id = r.id))""";

    private final JdbcTemplate jdbcTemplate;

    public AccountRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** New bookings point at these rows, so none can come in while the account is being deleted. */
    public void lock(Long userId) {
        jdbcTemplate.queryForList("SELECT id FROM users WHERE id = ? FOR UPDATE", userId);
        jdbcTemplate.queryForList("SELECT user_id FROM worker_profiles WHERE user_id = ? FOR UPDATE", userId);
        jdbcTemplate.queryForList("SELECT id FROM machines WHERE owner_id = ? ORDER BY id FOR UPDATE", userId);
        jdbcTemplate.queryForList("SELECT id FROM machine_rentals WHERE customer_id = ? ORDER BY id FOR UPDATE", userId);
        jdbcTemplate.queryForList("""
                SELECT id FROM work_requests WHERE customer_id = ? OR assigned_worker_id = ? ORDER BY id FOR UPDATE
                """, userId, userId);
    }

    /** Work or a rental that both sides count on, or that is about to be confirmed or paid. */
    public boolean hasActiveWork(Long userId) {
        return jdbcTemplate.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM work_requests
                               WHERE (customer_id = ? OR assigned_worker_id = ?)
                                 AND status IN ('HELD', 'AWAITING_PAYMENT', 'CONFIRMED'))
                    OR EXISTS (SELECT 1 FROM machine_rentals r JOIN machines m ON m.id = r.machine_id
                               WHERE (r.customer_id = ? OR m.owner_id = ?)
                                 AND r.status IN %s)
                """.formatted(RentalRepository.BLOCKING), Boolean.class, userId, userId, userId, userId);
    }

    /** Money that waits for a bKash number. */
    public boolean hasWaitingMoney(Long userId) {
        return jdbcTemplate.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM payouts WHERE user_id = ? AND sent_at IS NULL)", Boolean.class, userId);
    }

    /** An admin may still send this money back. */
    public boolean hasPaymentInReview(Long userId) {
        return jdbcTemplate.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM advance_payments WHERE payer_id = ? AND status = 'NEEDS_REVIEW')",
                Boolean.class, userId);
    }

    /** Bookings that still wait for this worker's answer. */
    public List<Long> findUnanswered(Long workerId) {
        return jdbcTemplate.queryForList("""
                SELECT id FROM work_requests
                WHERE assigned_worker_id = ? AND kind = 'DIRECT' AND status = 'REQUESTED' AND search_expires_at > NOW()
                """, Long.class, workerId);
    }

    public List<Long> findOpenJobs(Long customerId) {
        return jdbcTemplate.queryForList("""
                SELECT id FROM job_posts
                WHERE customer_id = ? AND status IN ('OPEN', 'PARTIALLY_FILLED') AND start_at > NOW()
                """, Long.class, customerId);
    }

    /** What a customer still waits for an answer to. Accepted requests are not part of it. */
    public List<Long> findWaitingRequests(Long customerId) {
        return jdbcTemplate.queryForList(
                "SELECT id FROM work_requests WHERE customer_id = ? AND status IN ('OPEN', 'REQUESTED')",
                Long.class, customerId);
    }

    /** Posts that show up in the app, or could come back when a booked worker cancels or the time is changed. */
    public List<Long> findUnfinishedJobs(Long customerId) {
        return jdbcTemplate.queryForList("""
                SELECT id FROM job_posts WHERE customer_id = ? AND status IN ('OPEN', 'PARTIALLY_FILLED', 'FILLED')
                  AND start_at > NOW() - INTERVAL '12 hours'
                """, Long.class, customerId);
    }

    public List<Long> findWaitingRentals(Long customerId) {
        return jdbcTemplate.queryForList(
                "SELECT id FROM machine_rentals WHERE customer_id = ? AND status = 'REQUESTED' AND end_at > NOW()",
                Long.class, customerId);
    }

    public void delete(Long userId, String fullName) {
        // News of other users names this one. This comes first, since it needs the links.
        jdbcTemplate.update("""
                UPDATE notifications n SET title = ?
                WHERE n.user_id <> ? AND n.title = ?
                  AND (n.link_id IN (SELECT id FROM work_requests WHERE customer_id = ? OR assigned_worker_id = ?)
                    OR n.link_id IN (SELECT job_post_id FROM job_applications WHERE worker_id = ?)
                    OR n.link_id IN (SELECT s.id FROM work_requests s JOIN work_requests o ON o.id = s.replaces_id
                                     WHERE o.assigned_worker_id = ?))
                """, DELETED_NAME, userId, fullName, userId, userId, userId, userId);

        // What this user wrote or placed. The rest of these requests goes with them, see the foreign keys.
        jdbcTemplate.update("DELETE FROM work_requests r WHERE r.customer_id = ? AND NOT " + KEPT, userId);
        jdbcTemplate.update("""
                DELETE FROM job_posts j WHERE j.customer_id = ?
                  AND NOT EXISTS (SELECT 1 FROM work_requests r WHERE r.job_post_id = j.id)
                """, userId);
        jdbcTemplate.update("""
                UPDATE work_requests SET note = NULL, job_address = job_area,
                       job_location = ST_SnapToGrid(job_location::geometry, 0.005)::geography
                WHERE customer_id = ?
                """, userId);
        jdbcTemplate.update("""
                UPDATE job_posts SET description = NULL, job_address = NULL,
                       job_location = ST_SnapToGrid(job_location::geometry, 0.005)::geography
                WHERE customer_id = ?
                """, userId);
        // Of the machine rentals only the ones that took place or had a payment stay.
        jdbcTemplate.update("""
                DELETE FROM machine_rentals r USING machines m
                WHERE m.id = r.machine_id AND r.status <> 'COMPLETED' AND ? IN (r.customer_id, m.owner_id)
                  AND NOT EXISTS (SELECT 1 FROM advance_payments a WHERE a.rental_id = r.id)
                """, userId);
        jdbcTemplate.update("UPDATE machine_rentals SET note = NULL WHERE customer_id = ?", userId);
        jdbcTemplate.update("""
                UPDATE machines SET status = 'INACTIVE', description = NULL, address = NULL, location = NULL
                WHERE owner_id = ?
                """, userId);
        jdbcTemplate.update("UPDATE work_request_history SET cancel_note = NULL WHERE actor_id = ?", userId);
        jdbcTemplate.update("UPDATE machine_rental_history SET cancel_note = NULL WHERE actor_id = ?", userId);
        // The stars belong to the rating of the other side.
        jdbcTemplate.update("UPDATE reviews SET comment = NULL WHERE reviewer_id = ?", userId);
        // Copies for an open report stay until an admin has decided, see ReportRepository.
        jdbcTemplate.update("""
                UPDATE reports SET snapshot = NULL, note = NULL WHERE status <> 'OPEN' AND ? IN (reporter_id, reported_id)
                """, userId);
        jdbcTemplate.update("UPDATE reports SET reporter_id = NULL WHERE reporter_id = ?", userId);
        jdbcTemplate.update("""
                UPDATE disputes d SET customer_statement = CASE WHEN r.customer_id = ? THEN NULL ELSE customer_statement END,
                       worker_statement = CASE WHEN r.assigned_worker_id = ? THEN NULL ELSE worker_statement END
                FROM work_requests r WHERE r.id = d.request_id AND ? IN (r.customer_id, r.assigned_worker_id)
                """, userId, userId, userId);
        jdbcTemplate.update("""
                UPDATE rental_damage_claims d SET owner_statement = CASE WHEN m.owner_id = ? THEN NULL ELSE owner_statement END,
                       renter_statement = CASE WHEN r.customer_id = ? THEN NULL ELSE renter_statement END
                FROM machine_rentals r JOIN machines m ON m.id = r.machine_id
                WHERE r.id = d.rental_id AND ? IN (r.customer_id, m.owner_id)
                """, userId, userId, userId);
        jdbcTemplate.update("UPDATE payouts SET bkash_number = NULL WHERE user_id = ?", userId);
        for (String own : List.of(
                "chat_messages WHERE sender_id = ?",
                "chat_deletions WHERE user_id = ?",
                "no_show_appeals WHERE user_id = ?",
                "owner_appeals WHERE user_id = ?",
                "reviews WHERE reviewee_id = ?",
                "job_applications WHERE worker_id = ?",
                "work_request_dispatches WHERE worker_id = ?",
                "worker_reservations WHERE worker_id = ?",
                "worker_skills WHERE worker_id = ?",
                "notifications WHERE user_id = ?",
                "push_subscriptions WHERE user_id = ?",
                "refresh_tokens WHERE user_id = ?",
                "password_reset_tokens WHERE user_id = ?",
                "email_verification_tokens WHERE user_id = ?",
                "service_offerings s WHERE s.provider_id = ? AND NOT EXISTS (SELECT 1 FROM booking_items b WHERE b.service_id = s.id)",
                "machine_photos p USING machines m WHERE m.id = p.machine_id AND m.owner_id = ?",
                "machines m WHERE m.owner_id = ? AND NOT EXISTS (SELECT 1 FROM booking_items b WHERE b.machine_id = m.id)"
                        + " AND NOT EXISTS (SELECT 1 FROM machine_rentals r WHERE r.machine_id = m.id)")) {
            jdbcTemplate.update("DELETE FROM " + own, userId);
        }

        if (!deleteRow(userId)) {
            emptyRow(userId);
        }
    }

    /** False when finished work or a payment still points at this user. */
    private boolean deleteRow(Long userId) {
        return jdbcTemplate.update("""
                DELETE FROM users u WHERE u.id = ?
                  AND NOT EXISTS (SELECT 1 FROM work_requests r WHERE u.id IN (r.customer_id, r.assigned_worker_id))
                  AND NOT EXISTS (SELECT 1 FROM job_posts j WHERE j.customer_id = u.id)
                  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = u.id)
                  AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.payer_id = u.id)
                  AND NOT EXISTS (SELECT 1 FROM booking_items i WHERE i.worker_id = u.id)
                  AND NOT EXISTS (SELECT 1 FROM service_offerings s WHERE s.provider_id = u.id)
                  AND NOT EXISTS (SELECT 1 FROM machines m WHERE m.owner_id = u.id)
                  AND NOT EXISTS (SELECT 1 FROM machine_rentals r WHERE r.customer_id = u.id)
                """, userId) == 1;
    }

    /** The email is free for a new account, and nobody can sign in to this one. */
    private void emptyRow(Long userId) {
        jdbcTemplate.update("""
                UPDATE worker_profiles SET bio = NULL, expected_daily_wage = 0, experience_years = 0,
                       is_online = FALSE, live_location = NULL, last_seen_at = NULL
                WHERE user_id = ?
                """, userId);
        jdbcTemplate.update("""
                UPDATE users SET full_name = ?, username = 'deleted-' || id, email = 'deleted-' || id || '@deleted.invalid',
                       phone = NULL, bkash_number = NULL, password_hash = '', address = NULL, profile_image_url = NULL,
                       location = NULL, is_active = FALSE, is_email_verified = FALSE, is_address_verified = FALSE,
                       updated_at = NOW()
                WHERE id = ?
                """, DELETED_NAME, userId);
    }
}
