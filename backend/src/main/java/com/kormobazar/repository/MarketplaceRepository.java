package com.kormobazar.repository;

import com.kormobazar.config.MatchingProperties;
import com.kormobazar.dto.MarketplaceResponse.LaborListing;
import com.kormobazar.dto.WorkerProfileResponse;
import com.kormobazar.dto.WorkerProfileResponse.BusyTime;
import com.kormobazar.dto.WorkerProfileResponse.ReviewItem;
import com.kormobazar.dto.WorkerResponses.Gig;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Read-only PostgreSQL queries for the public customer marketplace. */
@Repository
public class MarketplaceRepository {

    /** Country, division, district, post code, and coordinates saved when a place had no name. */
    private static final Pattern NOT_AN_AREA = Pattern.compile(
            "^[0-9০-৯.-]+$|(Bangladesh|Division|District|বাংলাদেশ|বিভাগ|জেলা)$");

    private final JdbcTemplate jdbcTemplate;
    private final MatchingProperties matching;

    public MarketplaceRepository(JdbcTemplate jdbcTemplate, MatchingProperties matching) {
        this.jdbcTemplate = jdbcTemplate;
        this.matching = matching;
    }

    /** Online workers first. The search leaves out the house part of an address, or guests could guess it.
     *  shortcut: shows up to the limit, add paging when an area has more workers. */
    public List<LaborListing> fetchLaborListings(String searchQuery, int limit) {
        String likePattern = "%" + searchQuery.toLowerCase() + "%";
        String sql = """
                SELECT * FROM (
                    SELECT u.id, u.username, u.full_name, u.address, u.profile_image_url,
                           wp.expected_daily_wage, wp.experience_years, wp.updated_at,
                           wp.is_online AND wp.last_seen_at > NOW() - make_interval(secs => ?) AS online,
                           STRING_AGG(CONCAT_WS(' ', c.name, c.name_bn), ' ') AS skill_text,
                           (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.reviewee_id = u.id AND r.hidden_at IS NULL) AS average_rating,
                           (SELECT COUNT(*) FROM reviews r WHERE r.reviewee_id = u.id AND r.hidden_at IS NULL) AS total_reviews,
                           %s
                    FROM worker_profiles wp
                    JOIN users u ON u.id = wp.user_id
                    JOIN worker_skills ws ON ws.worker_id = wp.user_id
                    JOIN categories c ON c.id = ws.category_id AND c.is_active
                    WHERE u.is_active AND u.suspended_at IS NULL AND u.role = 'WORKER'
                    GROUP BY u.id, wp.user_id
                ) t
                WHERE ? = '' OR LOWER(CONCAT_WS(' ', t.full_name, t.skill_text,
                                                     REGEXP_REPLACE(t.address, '^[^,]*,?', ''))) LIKE ?
                ORDER BY t.online DESC NULLS LAST, t.updated_at DESC
                LIMIT ?
                """.formatted(CustomerDashboardRepository.SKILL_ARRAYS);

        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new LaborListing(
                        rs.getLong("id"),
                        rs.getString("username"),
                        rs.getString("full_name"),
                        CustomerDashboardRepository.skills(rs),
                        area(rs.getString("address")),
                        rs.getBigDecimal("expected_daily_wage"),
                        rs.getInt("experience_years"),
                        rs.getBoolean("online"),
                        rs.getString("profile_image_url"),
                        rs.getDouble("average_rating"),
                        rs.getInt("total_reviews")
                ),
                matching.presenceTimeoutSeconds(), searchQuery, likePattern, limit
        );
    }

    /** "House 12, Road 5, Mirpur, Dhaka, Bangladesh" becomes "Mirpur, Dhaka". */
    static String area(String address) {
        if (address == null) {
            return null;
        }
        List<String> parts = Arrays.stream(address.split(","))
                .map(String::trim)
                .filter(part -> !part.isEmpty() && !NOT_AN_AREA.matcher(part).find())
                .toList();
        // One part alone could be the exact place.
        return parts.size() < 2 ? null : String.join(", ", parts.subList(parts.size() - 2, parts.size()));
    }

    /** Everything except the services. */
    public Optional<WorkerProfileResponse> findWorkerProfile(Long workerId, List<Gig> gigs) {
        return jdbcTemplate.query("""
                SELECT u.id, u.username, u.full_name, u.profile_image_url, u.address, u.created_at,
                       wp.bio, wp.expected_daily_wage, wp.experience_years, wp.service_radius_km,
                       wp.is_online AND wp.last_seen_at > NOW() - make_interval(secs => ?) AS online,
                       %s
                FROM worker_profiles wp
                JOIN users u ON u.id = wp.user_id
                JOIN worker_skills ws ON ws.worker_id = wp.user_id
                JOIN categories c ON c.id = ws.category_id AND c.is_active
                WHERE u.id = ? AND u.is_active AND u.suspended_at IS NULL AND u.role = 'WORKER'
                GROUP BY u.id, wp.user_id
                """.formatted(CustomerDashboardRepository.SKILL_ARRAYS),
                (rs, rowNum) -> {
                    List<ReviewItem> reviews = findReviews(workerId);
                    double average = reviews.stream().mapToInt(ReviewItem::rating).average().orElse(0);
                    return new WorkerProfileResponse(
                            rs.getLong("id"),
                            rs.getString("username"),
                            rs.getString("full_name"),
                            rs.getString("profile_image_url"),
                            area(rs.getString("address")),
                            rs.getString("bio"),
                            CustomerDashboardRepository.skills(rs),
                            gigs,
                            rs.getBigDecimal("expected_daily_wage"),
                            rs.getInt("experience_years"),
                            rs.getBigDecimal("service_radius_km"),
                            rs.getBoolean("online"),
                            rs.getObject("created_at", OffsetDateTime.class),
                            countCompletedJobs(workerId),
                            Math.round(average * 10) / 10.0,
                            reviews.size(),
                            reviews
                    );
                },
                matching.presenceTimeoutSeconds(), workerId
        ).stream().findFirst();
    }

    /** Taken time from now on, earliest first. Unpaid holds count too, since nobody else can book them. */
    public List<BusyTime> findBusyTimes(Long workerId) {
        return jdbcTemplate.query("""
                SELECT LOWER(during) AS start_at, UPPER(during) AS end_at FROM worker_reservations
                WHERE worker_id = ? AND status <> 'RELEASED' AND UPPER(during) > NOW()
                ORDER BY 1 LIMIT 200
                """,
                (rs, rowNum) -> new BusyTime(WorkerRepository.time(rs, "start_at"), WorkerRepository.time(rs, "end_at")),
                workerId);
    }

    private long countCompletedJobs(Long workerId) {
        return jdbcTemplate.queryForObject(
                """
                SELECT (SELECT COUNT(DISTINCT b.id)
                        FROM booking_items bi
                        JOIN bookings b ON b.id = bi.booking_id
                        WHERE bi.worker_id = ? AND b.status = 'COMPLETED')
                     + (SELECT COUNT(*) FROM work_requests WHERE assigned_worker_id = ? AND status = 'COMPLETED')
                """,
                Long.class,
                workerId, workerId
        );
    }

    private List<ReviewItem> findReviews(Long workerId) {
        return jdbcTemplate.query(
                """
                SELECT r.id, u.full_name AS reviewer_name, r.rating, r.comment, r.created_at
                FROM reviews r
                JOIN users u ON u.id = r.reviewer_id
                WHERE r.reviewee_id = ? AND r.hidden_at IS NULL
                ORDER BY r.created_at DESC
                LIMIT 20
                """,
                (rs, rowNum) -> new ReviewItem(
                        rs.getLong("id"),
                        rs.getString("reviewer_name"),
                        rs.getInt("rating"),
                        rs.getString("comment"),
                        rs.getObject("created_at", OffsetDateTime.class)
                ),
                workerId
        );
    }
}
