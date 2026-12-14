package com.kormobazar.repository;

import com.kormobazar.dto.MarketplaceResponse.EquipmentListing;
import com.kormobazar.dto.MarketplaceResponse.LaborListing;
import com.kormobazar.dto.WorkerProfileResponse;
import com.kormobazar.dto.WorkerProfileResponse.ReviewItem;
import com.kormobazar.dto.WorkerProfileResponse.SkillItem;
import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Read-only PostgreSQL queries for the public customer marketplace. */
@Repository
public class MarketplaceRepository {

    private final JdbcTemplate jdbcTemplate;

    public MarketplaceRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<LaborListing> fetchLaborListings(String searchQuery, int limit) {
        String likePattern = "%" + searchQuery.toLowerCase() + "%";
        String sql = """
                SELECT * FROM (
                    SELECT
                        wp.user_id,
                        u.full_name,
                        COALESCE(STRING_AGG(c.name, ', ' ORDER BY c.name), '') AS skills_csv,
                        wp.bio,
                        u.address,
                        wp.expected_daily_wage,
                        wp.experience_years,
                        wp.service_radius_km,
                        wp.availability_status,
                        u.is_nid_verified,
                        u.profile_image_url,
                        wp.updated_at
                    FROM worker_profiles wp
                    JOIN users u ON u.id = wp.user_id
                    LEFT JOIN worker_skills ws ON ws.worker_id = wp.user_id
                    LEFT JOIN categories c ON c.id = ws.category_id
                    WHERE u.is_active = TRUE
                    GROUP BY wp.user_id, u.full_name, wp.bio, u.address, wp.expected_daily_wage,
                             wp.experience_years, wp.service_radius_km, wp.availability_status,
                             u.is_nid_verified, u.profile_image_url, wp.updated_at
                ) t
                WHERE (? = ''
                    OR LOWER(t.full_name) LIKE ?
                    OR LOWER(t.skills_csv) LIKE ?
                    OR LOWER(COALESCE(t.bio, '')) LIKE ?
                    OR LOWER(COALESCE(t.address, '')) LIKE ?)
                ORDER BY (t.availability_status = 'AVAILABLE') DESC, t.updated_at DESC
                LIMIT ?
                """;

        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> {
                    String skillsCsv = rs.getString("skills_csv");
                    List<String> skills = skillsCsv == null || skillsCsv.isBlank()
                            ? List.of()
                            : Arrays.stream(skillsCsv.split(","))
                                    .map(String::trim)
                                    .filter(s -> !s.isEmpty())
                                    .toList();
                    String primaryOccupation = skills.isEmpty() ? "General Worker" : skills.get(0);

                    return new LaborListing(
                            rs.getLong("user_id"),
                            rs.getString("full_name"),
                            primaryOccupation,
                            skills,
                            rs.getString("bio"),
                            rs.getString("address"),
                            rs.getBigDecimal("expected_daily_wage"),
                            rs.getInt("experience_years"),
                            rs.getBigDecimal("service_radius_km"),
                            rs.getString("availability_status"),
                            rs.getBoolean("is_nid_verified"),
                            rs.getString("profile_image_url")
                    );
                },
                searchQuery,
                likePattern,
                likePattern,
                likePattern,
                likePattern,
                limit
        );
    }

    public List<EquipmentListing> fetchEquipmentListings(String searchQuery, int limit) {
        String likePattern = "%" + searchQuery.toLowerCase() + "%";
        String sql = """
                SELECT
                    m.id,
                    m.name,
                    c.name AS category_name,
                    m.description,
                    u.full_name AS owner_name,
                    u.address AS owner_address,
                    m.hourly_rate,
                    m.daily_rate,
                    m.weekly_rate,
                    m.operator_included,
                    m.delivery_available,
                    m.status
                FROM machines m
                JOIN categories c ON c.id = m.category_id
                JOIN users u ON u.id = m.owner_id
                WHERE u.is_active = TRUE
                  AND m.status <> 'INACTIVE'
                  AND (? = ''
                    OR LOWER(m.name) LIKE ?
                    OR LOWER(c.name) LIKE ?
                    OR LOWER(COALESCE(m.description, '')) LIKE ?
                    OR LOWER(u.full_name) LIKE ?
                    OR LOWER(COALESCE(u.address, '')) LIKE ?)
                ORDER BY (m.status = 'AVAILABLE') DESC, m.created_at DESC
                LIMIT ?
                """;

        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new EquipmentListing(
                        rs.getLong("id"),
                        rs.getString("name"),
                        rs.getString("category_name"),
                        rs.getString("description"),
                        rs.getString("owner_name"),
                        rs.getString("owner_address"),
                        rs.getBigDecimal("hourly_rate"),
                        rs.getBigDecimal("daily_rate"),
                        rs.getBigDecimal("weekly_rate"),
                        rs.getBoolean("operator_included"),
                        rs.getBoolean("delivery_available"),
                        rs.getString("status")
                ),
                searchQuery,
                likePattern,
                likePattern,
                likePattern,
                likePattern,
                likePattern,
                limit
        );
    }

    public Optional<WorkerProfileResponse> findWorkerProfile(Long workerId) {
        String workerSql = """
                SELECT
                    wp.user_id,
                    u.full_name,
                    u.username,
                    wp.bio,
                    u.address,
                    ST_Y(u.location::geometry) AS lat,
                    ST_X(u.location::geometry) AS lng,
                    wp.expected_daily_wage,
                    wp.experience_years,
                    wp.service_radius_km,
                    wp.availability_status,
                    u.is_nid_verified,
                    u.is_address_verified,
                    u.is_otp_verified,
                    u.profile_image_url,
                    u.created_at
                FROM worker_profiles wp
                JOIN users u ON u.id = wp.user_id
                WHERE wp.user_id = ? AND u.is_active = TRUE
                """;

        List<WorkerBaseRow> baseRows = jdbcTemplate.query(
                workerSql,
                (rs, rowNum) -> new WorkerBaseRow(
                        rs.getLong("user_id"),
                        rs.getString("full_name"),
                        rs.getString("username"),
                        rs.getString("bio"),
                        rs.getString("address"),
                        rs.getObject("lat", Double.class),
                        rs.getObject("lng", Double.class),
                        rs.getBigDecimal("expected_daily_wage"),
                        rs.getInt("experience_years"),
                        rs.getBigDecimal("service_radius_km"),
                        rs.getString("availability_status"),
                        rs.getBoolean("is_nid_verified"),
                        rs.getBoolean("is_address_verified"),
                        rs.getBoolean("is_otp_verified"),
                        rs.getString("profile_image_url"),
                        toOffsetDateTime(rs.getTimestamp("created_at"))
                ),
                workerId
        );

        if (baseRows.isEmpty()) {
            return Optional.empty();
        }
        WorkerBaseRow base = baseRows.get(0);

        List<SkillItem> skills = jdbcTemplate.query(
                """
                SELECT c.name, c.description
                FROM worker_skills ws
                JOIN categories c ON c.id = ws.category_id
                WHERE ws.worker_id = ?
                ORDER BY c.name
                """,
                (rs, rowNum) -> new SkillItem(
                        rs.getString("name"),
                        rs.getString("description")
                ),
                workerId
        );

        Long completedJobs = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(DISTINCT b.id)
                FROM booking_items bi
                JOIN bookings b ON b.id = bi.booking_id
                WHERE bi.worker_id = ? AND b.status = 'COMPLETED'
                """,
                Long.class,
                workerId
        );

        List<ReviewItem> reviews = jdbcTemplate.query(
                """
                SELECT r.id, u.full_name AS reviewer_name, r.rating, r.comment, r.created_at
                FROM reviews r
                JOIN users u ON u.id = r.reviewer_id
                WHERE r.reviewee_id = ?
                ORDER BY r.created_at DESC
                LIMIT 20
                """,
                (rs, rowNum) -> new ReviewItem(
                        rs.getLong("id"),
                        rs.getString("reviewer_name"),
                        rs.getInt("rating"),
                        rs.getString("comment"),
                        toOffsetDateTime(rs.getTimestamp("created_at"))
                ),
                workerId
        );

        double averageRating = reviews.isEmpty()
                ? 0.0
                : Math.round((reviews.stream().mapToInt(ReviewItem::rating).average().orElse(0.0)) * 10.0) / 10.0;

        String primaryOccupation = skills.isEmpty() ? "General Worker" : skills.get(0).name();

        return Optional.of(new WorkerProfileResponse(
                base.workerId(),
                base.fullName(),
                base.username(),
                primaryOccupation,
                skills,
                base.bio(),
                base.address(),
                base.latitude(),
                base.longitude(),
                base.expectedDailyWage(),
                base.experienceYears(),
                base.serviceRadiusKm(),
                base.availabilityStatus(),
                base.nidVerified(),
                base.addressVerified(),
                base.phoneVerified(),
                base.profileImageUrl(),
                base.memberSince(),
                completedJobs != null ? completedJobs : 0L,
                averageRating,
                reviews.size(),
                reviews
        ));
    }

    private static OffsetDateTime toOffsetDateTime(Timestamp ts) {
        return ts != null ? ts.toInstant().atOffset(ZoneOffset.UTC) : null;
    }

    private record WorkerBaseRow(
            Long workerId,
            String fullName,
            String username,
            String bio,
            String address,
            Double latitude,
            Double longitude,
            java.math.BigDecimal expectedDailyWage,
            int experienceYears,
            java.math.BigDecimal serviceRadiusKm,
            String availabilityStatus,
            boolean nidVerified,
            boolean addressVerified,
            boolean phoneVerified,
            String profileImageUrl,
            OffsetDateTime memberSince
    ) {}
}
