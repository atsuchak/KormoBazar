package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.AuditEntry;
import com.kormobazar.dto.AdminDtos.Page;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

/** What admins did. The database refuses to change or delete an entry. */
@Repository
public class AuditRepository {

    public static final String USER = "USER";
    public static final String PAYMENT = "PAYMENT";
    public static final String REPORT = "REPORT";
    public static final String DISPUTE = "DISPUTE";
    public static final String APPEAL = "APPEAL";
    public static final String CATEGORY = "CATEGORY";
    public static final String DAMAGE_CLAIM = "DAMAGE_CLAIM";
    public static final String OWNER_APPEAL = "OWNER_APPEAL";
    public static final String RENTAL = "RENTAL";
    public static final String CONTACT_REQUEST = "CONTACT_REQUEST";

    /** These two are not one thing of many, so their target id is 0. */
    public static final String SETTINGS = "SETTINGS";
    public static final String EXPORT = "EXPORT";
    public static final String ANNOUNCEMENT = "ANNOUNCEMENT";

    private final JdbcTemplate jdbcTemplate;
    private final JsonMapper jsonMapper;

    public AuditRepository(JdbcTemplate jdbcTemplate, JsonMapper jsonMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.jsonMapper = jsonMapper;
    }

    /** Call it inside the transaction of the action, so both are saved or neither. Never pass secrets. */
    public void save(
            Long adminId, AuditAction action, String targetType, Long targetId, String reason,
            Map<String, ?> oldValues, Map<String, ?> newValues
    ) {
        jdbcTemplate.update("""
                INSERT INTO admin_audit_log (admin_id, action, target_type, target_id, reason, old_values, new_values)
                VALUES (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb)
                """, adminId, action.name(), targetType, targetId, reason, json(oldValues), json(newValues));
    }

    /** The same action with the same words a moment ago, which is a double click. */
    public boolean isRepeated(Long adminId, AuditAction action, String targetType, Long targetId, String reason) {
        return jdbcTemplate.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM admin_audit_log
                               WHERE target_type = ? AND target_id = ? AND admin_id = ? AND action = ? AND reason = ?
                                 AND created_at > NOW() - INTERVAL '1 minute')
                """, Boolean.class, targetType, targetId, adminId, action.name(), reason);
    }

    /** Newest first. Null or empty filters are left out. @param from first and @param to last day in Bangladesh */
    public Page<AuditEntry> find(
            String admin, AuditAction action, String targetType, Long targetId, LocalDate from, LocalDate to,
            int limit, int offset
    ) {
        long[] total = {0};
        var items = jdbcTemplate.query("""
                SELECT l.id, a.full_name AS admin_name, l.action, l.target_type, l.target_id, l.reason,
                       l.old_values::text AS old_values, l.new_values::text AS new_values, l.created_at,
                       CASE WHEN l.target_type = 'USER' THEN t.full_name END AS target_name, COUNT(*) OVER () AS total
                FROM admin_audit_log l
                JOIN users a ON a.id = l.admin_id
                LEFT JOIN users t ON t.id = l.target_id
                WHERE (a.full_name ILIKE ? OR a.email ILIKE ?)
                  AND (?::text IS NULL OR l.action = ?)
                  AND (?::text IS NULL OR l.target_type = ?)
                  AND (?::bigint IS NULL OR l.target_id = ?)
                  AND (?::date IS NULL OR l.created_at >= ?::date::timestamp AT TIME ZONE 'Asia/Dhaka')
                  AND (?::date IS NULL OR l.created_at < (?::date + 1)::timestamp AT TIME ZONE 'Asia/Dhaka')
                ORDER BY l.id DESC LIMIT ? OFFSET ?
                """,
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return new AuditEntry(
                            rs.getLong("id"),
                            rs.getString("admin_name"),
                            AuditAction.valueOf(rs.getString("action")),
                            rs.getString("target_type"),
                            rs.getLong("target_id"),
                            rs.getString("target_name"),
                            rs.getString("reason"),
                            rs.getString("old_values"),
                            rs.getString("new_values"),
                            rs.getObject("created_at", OffsetDateTime.class));
                },
                AdminRepository.like(admin), AdminRepository.like(admin), name(action), name(action),
                targetType, targetType, targetId, targetId, from, from, to, to, limit, offset);
        return new Page<>(items, total[0], limit);
    }

    private static String name(AuditAction action) {
        return action == null ? null : action.name();
    }

    private String json(Map<String, ?> values) {
        return values == null ? null : jsonMapper.writeValueAsString(values);
    }
}
