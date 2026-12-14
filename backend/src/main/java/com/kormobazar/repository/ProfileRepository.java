package com.kormobazar.repository;

import com.kormobazar.dto.ProfileResponse.GeoPoint;
import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** PostGIS spatial queries and email verification token persistence. */
@Repository
public class ProfileRepository {

    private final JdbcTemplate jdbcTemplate;

    public ProfileRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Optional<GeoPoint> findUserLocation(Long userId) {
        String sql = """
                SELECT ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng
                FROM users
                WHERE id = ? AND location IS NOT NULL
                """;
        List<GeoPoint> rows = jdbcTemplate.query(
                sql,
                (rs, rowNum) -> new GeoPoint(rs.getDouble("lat"), rs.getDouble("lng")),
                userId
        );
        return rows.stream().findFirst();
    }

    public void updateUserLocationPoint(Long userId, double latitude, double longitude) {
        // PostGIS ST_MakePoint expects (longitude, latitude) for SRID 4326.
        String sql = """
                UPDATE users
                SET location = ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
                    updated_at = NOW()
                WHERE id = ?
                """;
        jdbcTemplate.update(sql, longitude, latitude, userId);
    }

    public void replaceEmailVerificationToken(Long userId, String token, OffsetDateTime expiresAt) {
        jdbcTemplate.update(
                "DELETE FROM email_verification_tokens WHERE user_id = ? AND used_at IS NULL",
                userId
        );
        jdbcTemplate.update(
                "INSERT INTO email_verification_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
                userId,
                token,
                Timestamp.from(expiresAt.toInstant())
        );
    }

    public Optional<Long> findValidEmailTokenUserId(String token) {
        String sql = """
                SELECT user_id
                FROM email_verification_tokens
                WHERE token = ? AND used_at IS NULL AND expires_at > NOW()
                """;
        List<Long> rows = jdbcTemplate.query(sql, (rs, rowNum) -> rs.getLong("user_id"), token);
        return rows.stream().findFirst();
    }

    public void markEmailTokenUsed(String token) {
        jdbcTemplate.update(
                "UPDATE email_verification_tokens SET used_at = NOW() WHERE token = ?",
                token
        );
    }
}
