package com.kormobazar.repository;

import com.kormobazar.config.MatchingProperties;
import com.kormobazar.dto.CustomerDashboardResponse.GigCard;
import com.kormobazar.dto.CustomerDashboardResponse.MapWorker;
import com.kormobazar.dto.GigRequest.PriceUnit;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import com.kormobazar.dto.WorkerResponses.Category;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Read-only queries for the customer home. Worker locations leave it only rounded to a grid of about 500 m. */
@Repository
public class CustomerDashboardRepository {

    /** Columns for {@link #skills}. Needs ws and c in the query, grouped by worker. */
    static final String SKILL_ARRAYS = """
            ARRAY_AGG(c.id ORDER BY c.id) AS skill_ids,
            ARRAY_AGG(c.name ORDER BY c.id) AS skill_names,
            ARRAY_AGG(c.name_bn ORDER BY c.id) AS skill_names_bn,
            ARRAY_AGG(c.icon ORDER BY c.id) AS skill_icons
            """;

    private final JdbcTemplate jdbcTemplate;
    private final MatchingProperties matching;

    public CustomerDashboardRepository(JdbcTemplate jdbcTemplate, MatchingProperties matching) {
        this.jdbcTemplate = jdbcTemplate;
        this.matching = matching;
    }

    /** Services workers have posted, nearest first. A null category means all. */
    public List<GigCard> findGigs(Long customerId, Long categoryId, int limit, int offset) {
        return jdbcTemplate.query("""
                SELECT s.id, s.title, s.description, s.base_price, s.price_unit,
                       u.id AS worker_id, u.username, u.full_name, u.profile_image_url,
                       COALESCE(wp.is_online AND wp.last_seen_at > NOW() - make_interval(secs => ?), FALSE) AS online,
                       c.id AS category_id, c.name AS category_name, c.name_bn AS category_name_bn, c.icon AS category_icon,
                       (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.reviewee_id = u.id AND r.hidden_at IS NULL) AS average_rating,
                       (SELECT COUNT(*) FROM reviews r WHERE r.reviewee_id = u.id AND r.hidden_at IS NULL) AS total_reviews,
                       ST_Distance(ST_SnapToGrid(COALESCE(wp.live_location, u.location)::geometry, 0.005)::geography,
                                   me.location) / 1000 AS distance_km
                FROM service_offerings s
                JOIN users u ON u.id = s.provider_id
                JOIN users me ON me.id = ?
                JOIN categories c ON c.id = s.category_id AND c.domain = 'LABOR' AND c.is_active
                LEFT JOIN worker_profiles wp ON wp.user_id = u.id
                WHERE s.availability_status = 'AVAILABLE' AND s.hidden_at IS NULL AND u.is_active AND u.suspended_at IS NULL AND u.role = 'WORKER'
                  AND (?::bigint IS NULL OR c.id = ?::bigint)
                ORDER BY distance_km NULLS LAST, s.id DESC
                LIMIT ? OFFSET ?
                """,
                (rs, rowNum) -> new GigCard(
                        rs.getLong("id"),
                        rs.getLong("worker_id"),
                        rs.getString("username"),
                        rs.getString("full_name"),
                        rs.getString("profile_image_url"),
                        rs.getBoolean("online"),
                        WorkerRepository.category(rs),
                        rs.getString("title"),
                        rs.getString("description"),
                        rs.getBigDecimal("base_price"),
                        PriceUnit.valueOf(rs.getString("price_unit")),
                        rs.getObject("distance_km", Double.class),
                        rs.getDouble("average_rating"),
                        rs.getInt("total_reviews")
                ),
                matching.presenceTimeoutSeconds(), customerId, categoryId, categoryId, limit, offset
        );
    }

    /** Workers around a point who are online now, nearest first. */
    public List<MapWorker> findWorkersNear(GeoPoint center, int radiusKm, int limit) {
        return jdbcTemplate.query("""
                SELECT near.*, ST_Y(near.shown) AS lat, ST_X(near.shown) AS lng,
                       ST_Distance(near.shown::geography, near.center) / 1000 AS distance_km
                FROM (
                    SELECT u.id, u.username, u.full_name, u.profile_image_url, wp.expected_daily_wage, wp.experience_years,
                           ST_SnapToGrid(COALESCE(wp.live_location, u.location)::geometry, 0.005) AS shown, me.center,
                           %s
                    FROM worker_profiles wp
                    JOIN users u ON u.id = wp.user_id
                    JOIN worker_skills ws ON ws.worker_id = wp.user_id
                    JOIN categories c ON c.id = ws.category_id AND c.domain = 'LABOR' AND c.is_active
                    CROSS JOIN (SELECT ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography AS center) me
                    WHERE u.is_active AND u.suspended_at IS NULL AND u.role = 'WORKER'
                      AND wp.is_online AND wp.last_seen_at > NOW() - make_interval(secs => ?)
                      AND ST_DWithin(COALESCE(wp.live_location, u.location), me.center, ?)
                    GROUP BY u.id, wp.user_id, me.center
                ) near
                ORDER BY distance_km, near.id
                LIMIT ?
                """.formatted(SKILL_ARRAYS),
                (rs, rowNum) -> new MapWorker(
                        rs.getLong("id"),
                        rs.getString("username"),
                        rs.getString("full_name"),
                        rs.getString("profile_image_url"),
                        skills(rs),
                        rs.getBigDecimal("expected_daily_wage"),
                        rs.getInt("experience_years"),
                        rs.getDouble("distance_km"),
                        rs.getDouble("lat"),
                        rs.getDouble("lng")
                ),
                center.longitude(), center.latitude(), matching.presenceTimeoutSeconds(), radiusKm * 1000, limit
        );
    }

    static List<Category> skills(ResultSet rs) throws SQLException {
        Long[] ids = (Long[]) rs.getArray("skill_ids").getArray();
        String[] names = (String[]) rs.getArray("skill_names").getArray();
        String[] namesBn = (String[]) rs.getArray("skill_names_bn").getArray();
        String[] icons = (String[]) rs.getArray("skill_icons").getArray();
        Category[] skills = new Category[ids.length];
        Arrays.setAll(skills, i -> new Category(ids[i], names[i], namesBn[i], icons[i]));
        return List.of(skills);
    }
}
