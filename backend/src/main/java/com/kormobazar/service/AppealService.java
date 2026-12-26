package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.AppealRow;
import com.kormobazar.dto.CaseDtos.CreateAppeal;
import com.kormobazar.dto.CaseDtos.DecideAppeal;
import com.kormobazar.dto.CaseDtos.MyAppeal;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AppealRepository;
import com.kormobazar.repository.AuditRepository;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Someone who was marked as a no-show can disagree within some days. The booking stays cancelled and no money moves. */
@Service
public class AppealService {

    private final AppealRepository appealRepository;
    private final AuditRepository auditRepository;
    private final NotificationService notifications;

    public AppealService(
            AppealRepository appealRepository, AuditRepository auditRepository, NotificationService notifications) {
        this.appealRepository = appealRepository;
        this.auditRepository = auditRepository;
        this.notifications = notifications;
    }

    /** One of the ids is null. */
    public MyAppeal getMine(Long userId, Long requestId, Long rentalId) {
        return appealRepository.findMine(userId, requestId, rentalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Not found"));
    }

    @Transactional
    public MyAppeal create(Long userId, CreateAppeal request) {
        getMine(userId, request.requestId(), request.rentalId());
        if (!appealRepository.create(userId, request.requestId(), request.rentalId(), request.text().trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "This is no longer possible");
        }
        return getMine(userId, request.requestId(), request.rentalId());
    }

    public Page<AppealRow> getAppeals(Boolean open, int page) {
        return appealRepository.find(open, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    @Transactional
    public AppealRow decide(Long adminId, Long id, DecideAppeal request) {
        AppealRow appeal = find(id);
        String reason = request.reason().trim();
        if (!appealRepository.close(id, request.accept(), reason, adminId)) {
            throw new ApiException(HttpStatus.CONFLICT, "This appeal is already decided");
        }
        if (request.accept()) {
            appealRepository.excuse(appeal);
        }
        notifications.notify(appeal.user().id(), request.accept() ? Type.APPEAL_ACCEPTED : Type.APPEAL_REJECTED, reason,
                appeal.requestId() != null ? appeal.requestId() : -appeal.rentalId());
        AppealRow after = find(id);
        auditRepository.save(adminId, AuditAction.DECIDE_APPEAL, AuditRepository.APPEAL, id, reason,
                Map.of("status", appeal.status()), Map.of("status", after.status()));
        return after;
    }

    private AppealRow find(Long id) {
        return appealRepository.find(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appeal not found"));
    }
}
