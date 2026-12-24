package com.kormobazar.repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Stores hashes of refresh tokens, so sessions can be revoked, and of password reset links. */
@Repository
public class RefreshTokenRepository {

    private final JdbcTemplate jdbcTemplate;

    public RefreshTokenRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void save(String tokenHash, Long userId, Instant expiresAt) {
        jdbcTemplate.update(
                "INSERT INTO refresh_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                tokenHash,
                userId,
                Timestamp.from(expiresAt)
        );
    }

    public Optional<Long> findActiveUserId(String tokenHash) {
        String sql = """
                SELECT rt.user_id
                FROM refresh_tokens rt
                JOIN users u ON u.id = rt.user_id
                WHERE rt.token_hash = ? AND rt.expires_at > NOW() AND u.is_active
                """;
        List<Long> rows = jdbcTemplate.query(sql, (rs, rowNum) -> rs.getLong("user_id"), tokenHash);
        return rows.stream().findFirst();
    }

    public void delete(String tokenHash) {
        jdbcTemplate.update("DELETE FROM refresh_tokens WHERE token_hash = ?", tokenHash);
    }

    public void deleteExpired(Long userId) {
        jdbcTemplate.update("DELETE FROM refresh_tokens WHERE user_id = ? AND expires_at <= NOW()", userId);
    }

    /** Signs the user out everywhere. */
    public void deleteAll(Long userId) {
        jdbcTemplate.update("DELETE FROM refresh_tokens WHERE user_id = ?", userId);
    }

    /** Replaces an older reset link of this user. */
    public void savePasswordReset(String tokenHash, Long userId, Instant expiresAt) {
        jdbcTemplate.update("""
                INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)
                ON CONFLICT (user_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at
                """, tokenHash, userId, Timestamp.from(expiresAt));
    }

    /** Uses the reset link up. Empty when it is unknown, expired or already used. */
    public Optional<Long> takePasswordReset(String tokenHash) {
        return jdbcTemplate.query(
                "DELETE FROM password_reset_tokens WHERE token_hash = ? AND expires_at > NOW() RETURNING user_id",
                (rs, rowNum) -> rs.getLong("user_id"), tokenHash).stream().findFirst();
    }
}
