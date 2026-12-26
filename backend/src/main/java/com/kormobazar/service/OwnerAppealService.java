package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.DecideAppeal;
import com.kormobazar.dto.CaseDtos.OwnerAppealDetails;
import com.kormobazar.dto.CaseDtos.OwnerAppealRow;
import com.kormobazar.dto.MachineDtos.MyMachines;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.OwnerAppealRepository;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** An owner who cancelled too many rentals asks for another chance, once for each block. */
@Service
public class OwnerAppealService {

    private final OwnerAppealRepository appealRepository;
    private final MachineService machineService;
    private final AuditRepository auditRepository;
    private final NotificationService notifications;

    public OwnerAppealService(
            OwnerAppealRepository appealRepository, MachineService machineService, AuditRepository auditRepository,
            NotificationService notifications) {
        this.appealRepository = appealRepository;
        this.machineService = machineService;
        this.auditRepository = auditRepository;
        this.notifications = notifications;
    }

    @Transactional
    public MyMachines create(Long ownerId, String text) {
        machineService.getOwn(ownerId);
        if (!appealRepository.create(ownerId, text.trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "This is no longer possible");
        }
        return machineService.getOwn(ownerId);
    }

    public Page<OwnerAppealRow> getAppeals(Boolean open, int page) {
        return appealRepository.find(open, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public OwnerAppealDetails getAppeal(Long id) {
        return appealRepository.findDetails(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appeal not found"));
    }

    /** An accepted appeal needs no other change, since only cancellations after it count, see MachineRepository. */
    @Transactional
    public OwnerAppealDetails decide(Long adminId, Long id, DecideAppeal request) {
        OwnerAppealRow appeal = getAppeal(id).appeal();
        String reason = request.reason().trim();
        if (!appealRepository.close(id, request.accept(), reason, adminId)) {
            throw new ApiException(HttpStatus.CONFLICT, "This appeal is already decided");
        }
        Long ownerId = appeal.user().id();
        notifications.notify(ownerId, request.accept() ? Type.OWNER_APPEAL_ACCEPTED : Type.OWNER_APPEAL_REJECTED, reason, ownerId);
        OwnerAppealDetails after = getAppeal(id);
        auditRepository.save(adminId, AuditAction.DECIDE_OWNER_APPEAL, AuditRepository.OWNER_APPEAL, id, reason,
                Map.of("status", appeal.status()), Map.of("status", after.appeal().status(), "owner", ownerId));
        return after;
    }
}
