package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.DamageDetails;
import com.kormobazar.dto.CaseDtos.DamageRow;
import com.kormobazar.dto.CaseDtos.DecideDamage;
import com.kormobazar.dto.CaseDtos.ReportedChat;
import com.kormobazar.dto.MachineDtos.Rental;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.DamageRepository;
import com.kormobazar.repository.ReportRepository;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A machine came back damaged. The owner names an amount and an admin decides. The deposit is held until then. */
@Service
public class DamageService {

    private final DamageRepository damageRepository;
    private final MachineService machineService;
    private final ReportRepository reportRepository;
    private final AuditRepository auditRepository;
    private final NotificationService notifications;

    public DamageService(
            DamageRepository damageRepository,
            MachineService machineService,
            ReportRepository reportRepository,
            AuditRepository auditRepository,
            NotificationService notifications
    ) {
        this.damageRepository = damageRepository;
        this.machineService = machineService;
        this.reportRepository = reportRepository;
        this.auditRepository = auditRepository;
        this.notifications = notifications;
    }

    /** Instead of confirming the return. */
    @Transactional
    public Rental report(Long ownerId, Long rentalId, String text, BigDecimal amount) {
        machineService.holdForDamage(ownerId, rentalId);
        damageRepository.open(rentalId, text.trim(), amount);
        return machineService.getRental(ownerId, rentalId);
    }

    @Transactional
    public Rental answer(Long renterId, Long rentalId, String text) {
        machineService.getRental(renterId, rentalId);
        if (!damageRepository.answer(rentalId, renterId, text.trim())) {
            throw new ApiException(HttpStatus.GONE, "This is no longer possible");
        }
        return machineService.getRental(renterId, rentalId);
    }

    public Page<DamageRow> getClaims(Boolean open, int page) {
        return damageRepository.find(open, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public DamageDetails getClaim(Long id) {
        return damageRepository.findDetails(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Damage claim not found"));
    }

    /** A private chat is only shown on purpose, and every look at it is kept in the audit log. */
    @Transactional
    public ReportedChat readChat(Long adminId, Long id) {
        Long rentalId = getClaim(id).claim().rentalId();
        auditRepository.save(adminId, AuditAction.READ_CHAT, AuditRepository.DAMAGE_CLAIM, id,
                "Opened the chat of the rental", null, null);
        return new ReportedChat(reportRepository.copyChat(-rentalId));
    }

    /** Completes the rental and shares out the deposit. */
    @Transactional
    public DamageDetails decide(Long adminId, Long id, DecideDamage request) {
        DamageRow claim = getClaim(id).claim();
        BigDecimal approved = request.approve() ? request.amount() : null;
        if (approved != null && approved.compareTo(claim.claimed()) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The amount is higher than the owner asked for");
        }
        String reason = request.reason().trim();
        // The amount first, since the deposit is shared out by it.
        if (!damageRepository.close(id, approved, reason, adminId)) {
            throw new ApiException(HttpStatus.CONFLICT, "This claim is already decided");
        }
        machineService.completeAfterDamage(claim.rentalId(), adminId);
        notifications.notify(claim.owner().id(), Type.RENT_DAMAGE_DECIDED, reason, claim.rentalId());
        notifications.notify(claim.renter().id(), Type.RENT_DAMAGE_DECIDED, reason, claim.rentalId());
        Map<String, Object> after = new HashMap<>();
        after.put("status", approved == null ? "REJECTED" : "APPROVED");
        after.put("rental", claim.rentalId());
        after.put("claimed", claim.claimed());
        after.put("approved", approved);
        auditRepository.save(adminId, AuditAction.DECIDE_DAMAGE, AuditRepository.DAMAGE_CLAIM, id, reason,
                Map.of("status", claim.status()), after);
        return getClaim(id);
    }
}
