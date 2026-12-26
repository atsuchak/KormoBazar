package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.DecideDispute;
import com.kormobazar.dto.CaseDtos.DisputeDecision;
import com.kormobazar.dto.CaseDtos.DisputeDetails;
import com.kormobazar.dto.CaseDtos.DisputeRow;
import com.kormobazar.dto.CaseDtos.ReportedChat;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.DisputeRepository;
import com.kormobazar.repository.ReportRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.repository.WorkRequestRepository.Booking;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The two sides do not agree that the work is done, so an admin decides. Until then nobody can change the work. */
@Service
public class DisputeService {

    private final DisputeRepository disputeRepository;
    private final WorkRequestRepository workRequestRepository;
    private final WorkRequestService workRequestService;
    private final UserRepository userRepository;
    private final ReportRepository reportRepository;
    private final AuditRepository auditRepository;
    private final NotificationService notifications;

    public DisputeService(
            DisputeRepository disputeRepository,
            WorkRequestRepository workRequestRepository,
            WorkRequestService workRequestService,
            UserRepository userRepository,
            ReportRepository reportRepository,
            AuditRepository auditRepository,
            NotificationService notifications
    ) {
        this.disputeRepository = disputeRepository;
        this.workRequestRepository = workRequestRepository;
        this.workRequestService = workRequestService;
        this.userRepository = userRepository;
        this.reportRepository = reportRepository;
        this.auditRepository = auditRepository;
        this.notifications = notifications;
    }

    /** The first side opens the dispute, the other one can answer once. Suspended users too, since the work is agreed. */
    @Transactional
    public void say(Long userId, Long requestId, String statement) {
        User user = userRepository.findById(userId).filter(User::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "This account cannot do that"));
        String text = statement.trim();
        Optional<Booking> opened = workRequestRepository.dispute(requestId, userId);
        if (opened.isPresent()) {
            boolean byWorker = userId.equals(opened.get().workerId());
            disputeRepository.open(requestId, byWorker, text);
            notifications.notify(byWorker ? opened.get().customerId() : opened.get().workerId(),
                    Type.DISPUTE_OPENED, user.getFullName(), requestId);
        } else if (!disputeRepository.addStatement(requestId, userId, text)) {
            throw new ApiException(HttpStatus.CONFLICT, "This is not possible for this work now");
        }
    }

    public Page<DisputeRow> getDisputes(Boolean open, int page) {
        return disputeRepository.find(open, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public DisputeDetails getDispute(Long id) {
        return disputeRepository.findDetails(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Dispute not found"));
    }

    /** A private chat is only shown on purpose, and every look at it is kept in the audit log. */
    @Transactional
    public ReportedChat readChat(Long adminId, Long id) {
        Long requestId = getDispute(id).dispute().requestId();
        auditRepository.save(adminId, AuditAction.READ_CHAT, AuditRepository.DISPUTE, id,
                "Opened the chat of the work", null, null);
        return new ReportedChat(reportRepository.copyChat(requestId));
    }

    /** Ends the work, with the same payouts as when the two sides had ended it. */
    @Transactional
    public DisputeDetails decide(Long adminId, Long id, DecideDispute request) {
        DisputeDetails before = getDispute(id);
        Long requestId = before.dispute().requestId();
        // The work first, in the same order as when a dispute is opened.
        Booking booking = workRequestRepository.lockDisputed(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This dispute is already decided"));
        DisputeDecision decision = request.decision();
        if (decision == DisputeDecision.COMPLETE_WITH_EXTRA && before.extraMinutes() == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "There is no extra time to charge");
        }
        String reason = request.reason().trim();
        disputeRepository.close(id, decision.status(), reason, adminId);
        workRequestService.settle(booking, decision, adminId);
        notifications.notify(booking.customerId(), Type.DISPUTE_DECIDED, reason, requestId);
        notifications.notify(booking.workerId(), Type.DISPUTE_DECIDED, reason, requestId);
        auditRepository.save(adminId, AuditAction.DECIDE_DISPUTE, AuditRepository.DISPUTE, id, reason,
                Map.of("status", "OPEN"), Map.of("status", decision.status(), "booking", requestId));
        return getDispute(id);
    }
}
