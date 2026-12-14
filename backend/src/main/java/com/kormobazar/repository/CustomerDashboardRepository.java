package com.kormobazar.repository;

import com.kormobazar.dto.CustomerDashboardResponse.CustomerBookingSummary;
import com.kormobazar.dto.CustomerDashboardResponse.DashboardStats;
import com.kormobazar.dto.CustomerDashboardResponse.MarketplaceMachineItem;
import com.kormobazar.dto.CustomerDashboardResponse.MarketplaceServiceItem;
import com.kormobazar.dto.CustomerDashboardResponse.MarketplaceWorkerItem;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Read-only PostgreSQL queries for customer dashboard metrics and marketplace previews. */
@Repository
public class CustomerDashboardRepository {

    private final JdbcTemplate jdbcTemplate;

    public CustomerDashboardRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public DashboardStats fetchStats(Long customerId) {
        long activeBookings = queryCount(
                "SELECT COUNT(*) FROM bookings WHERE customer_id = ? AND status IN ('PENDING', 'ACCEPTED', 'IN_PROGRESS')",
                customerId
        );
        long completedJobs = queryCount(
                "SELECT COUNT(*) FROM bookings WHERE customer_id = ? AND status = 'COMPLETED'",
                customerId
        );
        long totalPosts = queryCount(
                "SELECT COUNT(*) FROM bookings WHERE customer_id = ?",
                customerId
        );
        BigDecimal escrowHeld = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payer_id = ? AND payment_status = 'VALIDATED' AND escrow_status = 'HELD'",
                BigDecimal.class,
                customerId
        );
        long unreadNotifications = queryCount(
                "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = FALSE",
                customerId
        );
        long availableWorkers = queryCount(
                "SELECT COUNT(*) FROM worker_profiles WHERE availability_status = 'AVAILABLE'"
        );
        long availableMachines = queryCount(
                "SELECT COUNT(*) FROM machines WHERE status = 'AVAILABLE'"
        );
        long availableServices = queryCount(
                "SELECT COUNT(*) FROM service_offerings WHERE availability_status = 'AVAILABLE'"
        );

        return new DashboardStats(
                activeBookings,
                completedJobs,
                totalPosts,
                escrowHeld != null ? escrowHeld : BigDecimal.ZERO,
                unreadNotifications,
                availableWorkers,
                availableMachines,
                availableServices
        );
    }

    public List<CustomerBookingSummary> fetchRecentBookings(Long customerId, int limit) {
        String sql = """
                SELECT id, booking_type, job_address, notes, total_amount, status, start_at, end_at, created_at
                FROM bookings
                WHERE customer_id = ?
                ORDER BY created_at DESC
                LIMIT ?
                """;
        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new CustomerBookingSummary(
                        rs.getLong("id"),
                        rs.getString("booking_type"),
                        rs.getString("job_address"),
                        rs.getString("notes"),
                        rs.getBigDecimal("total_amount"),
                        rs.getString("status"),
                        toOffsetDateTime(rs.getTimestamp("start_at")),
                        toOffsetDateTime(rs.getTimestamp("end_at")),
                        toOffsetDateTime(rs.getTimestamp("created_at"))
                ),
                customerId,
                limit
        );
    }

    public List<MarketplaceWorkerItem> fetchAvailableWorkers(int limit) {
        String sql = """
                SELECT
                    wp.user_id,
                    u.full_name,
                    u.address,
                    COALESCE(STRING_AGG(c.name, ', ' ORDER BY c.name), '') AS skills,
                    wp.expected_daily_wage,
                    wp.experience_years,
                    wp.service_radius_km,
                    wp.availability_status,
                    u.is_nid_verified
                FROM worker_profiles wp
                JOIN users u ON u.id = wp.user_id
                LEFT JOIN worker_skills ws ON ws.worker_id = wp.user_id
                LEFT JOIN categories c ON c.id = ws.category_id
                WHERE u.is_active = TRUE
                GROUP BY wp.user_id, u.full_name, u.address, wp.expected_daily_wage,
                         wp.experience_years, wp.service_radius_km, wp.availability_status, u.is_nid_verified
                ORDER BY (wp.availability_status = 'AVAILABLE') DESC, wp.updated_at DESC
                LIMIT ?
                """;
        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new MarketplaceWorkerItem(
                        rs.getLong("user_id"),
                        rs.getString("full_name"),
                        rs.getString("address"),
                        rs.getString("skills"),
                        rs.getBigDecimal("expected_daily_wage"),
                        rs.getInt("experience_years"),
                        rs.getBigDecimal("service_radius_km"),
                        rs.getString("availability_status"),
                        rs.getBoolean("is_nid_verified")
                ),
                limit
        );
    }

    public List<MarketplaceMachineItem> fetchAvailableMachines(int limit) {
        String sql = """
                SELECT
                    m.id,
                    m.name,
                    c.name AS category_name,
                    u.full_name AS owner_name,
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
                ORDER BY (m.status = 'AVAILABLE') DESC, m.created_at DESC
                LIMIT ?
                """;
        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new MarketplaceMachineItem(
                        rs.getLong("id"),
                        rs.getString("name"),
                        rs.getString("category_name"),
                        rs.getString("owner_name"),
                        rs.getBigDecimal("hourly_rate"),
                        rs.getBigDecimal("daily_rate"),
                        rs.getBigDecimal("weekly_rate"),
                        rs.getBoolean("operator_included"),
                        rs.getBoolean("delivery_available"),
                        rs.getString("status")
                ),
                limit
        );
    }

    public List<MarketplaceServiceItem> fetchAvailableServices(int limit) {
        String sql = """
                SELECT
                    s.id,
                    s.title,
                    c.name AS category_name,
                    u.full_name AS provider_name,
                    s.base_price,
                    s.price_unit,
                    s.availability_status
                FROM service_offerings s
                JOIN categories c ON c.id = s.category_id
                JOIN users u ON u.id = s.provider_id
                WHERE u.is_active = TRUE
                ORDER BY (s.availability_status = 'AVAILABLE') DESC, s.created_at DESC
                LIMIT ?
                """;
        return jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new MarketplaceServiceItem(
                        rs.getLong("id"),
                        rs.getString("title"),
                        rs.getString("category_name"),
                        rs.getString("provider_name"),
                        rs.getBigDecimal("base_price"),
                        rs.getString("price_unit"),
                        rs.getString("availability_status")
                ),
                limit
        );
    }

    private long queryCount(String sql, Object... args) {
        Long count = jdbcTemplate.queryForObject(sql, Long.class, args);
        return count != null ? count : 0L;
    }

    private static OffsetDateTime toOffsetDateTime(Timestamp ts) {
        return ts != null ? ts.toInstant().atOffset(ZoneOffset.UTC) : null;
    }
}
