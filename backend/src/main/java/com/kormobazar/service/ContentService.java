package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.AddCategory;
import com.kormobazar.dto.CaseDtos.CategoryRow;
import com.kormobazar.dto.CaseDtos.ContentKind;
import com.kormobazar.dto.CaseDtos.ContentRow;
import com.kormobazar.dto.CaseDtos.EditCategory;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.ContentRepository;
import com.kormobazar.repository.ContentRepository.Owned;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Admins hide gigs, job posts, machines and reviews, and take care of the categories. */
@Service
public class ContentService {

    private static final int MAX_SUBJECT = 500;

    private final ContentRepository contentRepository;
    private final AuditRepository auditRepository;
    private final NotificationService notifications;

    public ContentService(
            ContentRepository contentRepository, AuditRepository auditRepository, NotificationService notifications) {
        this.contentRepository = contentRepository;
        this.auditRepository = auditRepository;
        this.notifications = notifications;
    }

    public Page<ContentRow> getContent(ContentKind kind, String query, Boolean hidden, int page) {
        return contentRepository.find(kind, query, hidden, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    Optional<Boolean> isHidden(ContentKind kind, Long id) {
        return contentRepository.isHidden(kind, id);
    }

    /** Agreed work and rentals go on. Nobody new can book, apply or be accepted. */
    @Transactional
    public void hide(Long adminId, ContentKind kind, Long id, String reason) {
        String text = reason.trim();
        Owned owned = contentRepository.hide(kind, id, text).orElseThrow(() -> notPossible(kind, id));
        tell(owned, Type.CONTENT_HIDDEN, text);
        auditRepository.save(adminId, AuditAction.HIDE_CONTENT, kind.name(), id, text, null, Map.of("title", owned.title()));
    }

    @Transactional
    public void show(Long adminId, ContentKind kind, Long id, String reason) {
        String text = reason.trim();
        Owned owned = contentRepository.show(kind, id).orElseThrow(() -> notPossible(kind, id));
        tell(owned, Type.CONTENT_SHOWN, text);
        auditRepository.save(adminId, AuditAction.SHOW_CONTENT, kind.name(), id, text, null, Map.of("title", owned.title()));
    }

    /** The whole reason of a hidden post is next to the post itself. */
    private void tell(Owned owned, Type type, String reason) {
        String subject = owned.title() + ": " + reason;
        notifications.notify(owned.ownerId(), type,
                subject.length() > MAX_SUBJECT ? subject.substring(0, MAX_SUBJECT) : subject, owned.ownerId());
    }

    private ApiException notPossible(ContentKind kind, Long id) {
        return contentRepository.isHidden(kind, id).isEmpty()
                ? new ApiException(HttpStatus.NOT_FOUND, "This no longer exists")
                : new ApiException(HttpStatus.CONFLICT, "This was already changed");
    }

    public List<CategoryRow> getCategories() {
        return contentRepository.findCategories();
    }

    @Transactional
    public void addCategory(Long adminId, AddCategory request) {
        Long id = contentRepository.addCategory(request).orElseThrow(ContentService::nameTaken);
        auditRepository.save(adminId, AuditAction.ADD_CATEGORY, AuditRepository.CATEGORY, id, request.reason().trim(), null,
                Map.of("name", request.name().trim(), "bangla", request.nameBn().trim(), "domain", request.domain()));
    }

    /** Switched off, it cannot be chosen for anything new. Old bookings, posts and machines keep it. */
    @Transactional
    public void editCategory(Long adminId, Long id, EditCategory request) {
        contentRepository.lockCategory(id);
        CategoryRow before = contentRepository.findCategories().stream().filter(row -> row.id().equals(id)).findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Category not found"));
        if (!contentRepository.editCategory(id, request)) {
            throw nameTaken();
        }
        auditRepository.save(adminId, AuditAction.EDIT_CATEGORY, AuditRepository.CATEGORY, id, request.reason().trim(),
                Map.of("name", before.name(), "bangla", before.nameBn() == null ? "" : before.nameBn(), "active", before.active()),
                Map.of("name", request.name().trim(), "bangla", request.nameBn().trim(), "active", request.active()));
    }

    private static ApiException nameTaken() {
        return new ApiException(HttpStatus.CONFLICT, "There is already a category with this name");
    }
}
