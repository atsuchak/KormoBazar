package com.kormobazar.repository;

import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.AddCategory;
import com.kormobazar.dto.CaseDtos.CategoryDomain;
import com.kormobazar.dto.CaseDtos.CategoryRow;
import com.kormobazar.dto.CaseDtos.ContentKind;
import com.kormobazar.dto.CaseDtos.ContentRow;
import com.kormobazar.dto.CaseDtos.EditCategory;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** What admins can take off the market, and the categories. */
@Repository
public class ContentRepository {

    /** The SQL of each kind is fixed, nothing in it comes from a request. */
    private static final Map<ContentKind, Source> SOURCES = Map.of(
            ContentKind.GIG, new Source("service_offerings", "provider_id", "x.title", "x.description"),
            ContentKind.JOB_POST, new Source("job_posts", "customer_id", "x.title", "x.description"),
            ContentKind.MACHINE, new Source("machines", "owner_id", "x.name", "x.description"),
            ContentKind.REVIEW, new Source("reviews", "reviewer_id", "x.rating || ' of 5 stars'", "x.comment"));

    private static final String CATEGORY_SQL = """
            SELECT c.*, (SELECT COUNT(*) FROM service_offerings s WHERE s.category_id = c.id)
                      + (SELECT COUNT(*) FROM job_posts j WHERE j.category_id = c.id)
                      + (SELECT COUNT(*) FROM worker_skills w WHERE w.category_id = c.id)
                      + (SELECT COUNT(*) FROM machines m WHERE m.category_id = c.id) AS uses
            FROM categories c WHERE c.domain IN ('LABOR', 'MACHINERY')""";

    private final JdbcTemplate jdbcTemplate;

    public ContentRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private record Source(String table, String owner, String title, String text) {}

    /** Someone's content, for the news about it. */
    public record Owned(Long ownerId, String title) {}

    /** Newest first. A null filter is left out. */
    public Page<ContentRow> find(ContentKind kind, String query, Boolean hidden, int limit, int offset) {
        Source source = SOURCES.get(kind);
        String like = AdminRepository.like(query);
        long[] total = {0};
        List<ContentRow> items = jdbcTemplate.query("""
                SELECT x.id, %3$s AS title, %4$s AS text, x.hidden_at, x.hidden_reason, x.created_at,
                       u.id AS owner_id, u.full_name AS owner_name, COUNT(*) OVER () AS total
                FROM %1$s x JOIN users u ON u.id = x.%2$s
                WHERE (%3$s ILIKE ? OR %4$s ILIKE ? OR u.full_name ILIKE ?)
                  AND (?::boolean IS NULL OR (x.hidden_at IS NOT NULL) = ?)
                ORDER BY x.id DESC LIMIT ? OFFSET ?
                """.formatted(source.table, source.owner, source.title, source.text),
                (rs, rowNum) -> {
                    total[0] = rs.getLong("total");
                    return new ContentRow(
                            rs.getLong("id"),
                            rs.getString("title"),
                            rs.getString("text"),
                            AdminBookingRepository.person(rs, "owner_id", "owner_name"),
                            rs.getString("hidden_reason"),
                            WorkerRepository.time(rs, "hidden_at"),
                            WorkerRepository.time(rs, "created_at"));
                }, like, like, like, hidden, hidden, limit, offset);
        return new Page<>(items, total[0], limit);
    }

    /** Empty when it does not exist any more. */
    public Optional<Boolean> isHidden(ContentKind kind, Long id) {
        return jdbcTemplate.queryForList(
                "SELECT hidden_at IS NOT NULL FROM " + SOURCES.get(kind).table + " WHERE id = ?", Boolean.class, id)
                .stream().findFirst();
    }

    /** Empty when it is hidden already. */
    public Optional<Owned> hide(ContentKind kind, Long id, String reason) {
        return change(kind, "hidden_at = NOW(), hidden_reason = ?", "x.hidden_at IS NULL", reason, id);
    }

    /** Empty when it is not hidden. */
    public Optional<Owned> show(ContentKind kind, Long id) {
        return change(kind, "hidden_at = NULL, hidden_reason = NULL", "x.hidden_at IS NOT NULL", id);
    }

    private Optional<Owned> change(ContentKind kind, String set, String condition, Object... params) {
        Source source = SOURCES.get(kind);
        return jdbcTemplate.query(
                "UPDATE %s x SET %s WHERE x.id = ? AND %s RETURNING x.%s, LEFT(%s, 80)".formatted(
                        source.table, set, condition, source.owner, source.title),
                (rs, rowNum) -> new Owned(rs.getLong(1), rs.getString(2)), params).stream().findFirst();
    }

    public List<CategoryRow> findCategories() {
        return jdbcTemplate.query(CATEGORY_SQL + " ORDER BY c.domain, c.id", (rs, rowNum) -> new CategoryRow(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getString("name_bn"),
                CategoryDomain.valueOf(rs.getString("domain")),
                rs.getBoolean("is_active"),
                rs.getInt("uses")));
    }

    public void lockCategory(Long id) {
        jdbcTemplate.queryForList("SELECT id FROM categories WHERE id = ? FOR UPDATE", id);
    }

    /** Empty when the name is taken. */
    public Optional<Long> addCategory(AddCategory category) {
        return jdbcTemplate.queryForList("""
                INSERT INTO categories (name, name_bn, domain, icon) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id
                """, Long.class, category.name().trim(), category.nameBn().trim(), category.domain().name(),
                category.name().trim()).stream().findFirst();
    }

    /** False when another category has the name. */
    public boolean editCategory(Long id, EditCategory category) {
        return jdbcTemplate.update("""
                UPDATE categories c SET name = ?, name_bn = ?, is_active = ?
                WHERE c.id = ? AND NOT EXISTS (SELECT 1 FROM categories o
                                               WHERE o.domain = c.domain AND o.id <> c.id AND LOWER(o.name) = LOWER(?))
                """, category.name().trim(), category.nameBn().trim(), category.active(), id, category.name().trim()) == 1;
    }
}
