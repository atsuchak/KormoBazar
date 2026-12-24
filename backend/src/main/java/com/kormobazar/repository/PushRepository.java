package com.kormobazar.repository;

import com.kormobazar.dto.PushDtos.Subscribe;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Browsers that receive web push. */
@Repository
public class PushRepository {

    private static final int MAX_PER_USER = 10;

    private final JdbcTemplate jdbcTemplate;

    public PushRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record Subscription(String endpoint, String p256dh, String auth, String lang, boolean worker) {}

    /** A browser belongs to the user who signed in there last. Only the newest browsers of a user are kept. */
    public void save(Long userId, Subscribe browser) {
        jdbcTemplate.update("""
                INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, lang) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (endpoint) DO UPDATE
                SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, lang = EXCLUDED.lang
                """, userId, browser.endpoint(), browser.p256dh(), browser.auth(), browser.lang());
        jdbcTemplate.update("""
                DELETE FROM push_subscriptions WHERE user_id = ? AND id NOT IN
                    (SELECT id FROM push_subscriptions WHERE user_id = ? ORDER BY id DESC LIMIT ?)
                """, userId, userId, MAX_PER_USER);
    }

    public List<Subscription> find(Long userId) {
        return jdbcTemplate.query("""
                SELECT p.endpoint, p.p256dh, p.auth, p.lang, u.role = 'WORKER' AS worker
                FROM push_subscriptions p JOIN users u ON u.id = p.user_id
                WHERE p.user_id = ? AND u.is_active
                """,
                (rs, rowNum) -> new Subscription(
                        rs.getString("endpoint"), rs.getString("p256dh"), rs.getString("auth"),
                        rs.getString("lang"), rs.getBoolean("worker")),
                userId);
    }

    public void delete(Long userId, String endpoint) {
        jdbcTemplate.update("DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?", userId, endpoint);
    }
}
