package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.ContactDtos.ContactRow;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Visitors of the landing page who want a call. */
@Repository
public class ContactRepository {

    private final JdbcTemplate jdbcTemplate;

    public ContactRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** @param phone null counts the requests of everybody */
    public int countInLastDay(String phone) {
        return jdbcTemplate.queryForObject("""
                SELECT COUNT(*) FROM contact_requests
                WHERE created_at > NOW() - INTERVAL '1 day' AND (?::text IS NULL OR phone = ?)
                """, Integer.class, phone, phone);
    }

    public void create(String phone, String question) {
        jdbcTemplate.update("INSERT INTO contact_requests (phone, question) VALUES (?, ?)", phone, question);
    }

    public int countOpen() {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM contact_requests WHERE called_at IS NULL", Integer.class);
    }

    /** Who still waits, the oldest first, or who was called, the latest first. */
    public Page<ContactRow> find(boolean open, int limit, int offset) {
        long[] total = {0};
        List<ContactRow> items = jdbcTemplate.query("""
                SELECT c.*, a.full_name AS admin_name, COUNT(*) OVER () AS total
                FROM contact_requests c LEFT JOIN users a ON a.id = c.called_by
                WHERE (c.called_at IS NULL) = ?
                ORDER BY c.called_at DESC, c.id LIMIT ? OFFSET ?
                """, (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return new ContactRow(
                            rs.getLong("id"),
                            rs.getString("phone"),
                            rs.getString("question"),
                            WorkerRepository.time(rs, "created_at"),
                            rs.getString("admin_name"),
                            WorkerRepository.time(rs, "called_at"),
                            rs.getString("note"));
                }, open, limit, offset);
        return new Page<>(items, total[0], limit);
    }

    /** False when it does not exist or somebody has called already. */
    public boolean markCalled(Long id, Long adminId, String note) {
        return jdbcTemplate.update(
                "UPDATE contact_requests SET called_by = ?, called_at = NOW(), note = ? WHERE id = ? AND called_at IS NULL",
                adminId, note, id) == 1;
    }
}
