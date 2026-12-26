package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.CaseDtos.ContentKind;
import com.kormobazar.dto.CaseDtos.CreateReport;
import com.kormobazar.dto.CaseDtos.DecideReport;
import com.kormobazar.dto.CaseDtos.ReportDetails;
import com.kormobazar.dto.CaseDtos.ReportRow;
import com.kormobazar.dto.CaseDtos.ReportTarget;
import com.kormobazar.dto.CaseDtos.ReportedChat;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.ChatRepository;
import com.kormobazar.repository.ReportRepository;
import com.kormobazar.repository.ReportRepository.Case;
import com.kormobazar.repository.ReportRepository.Reported;
import com.kormobazar.repository.UserRepository;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Complaints of users about content, chats and each other. The reported user never learns who complained. */
@Service
public class ReportService {

    static final int MAX_PER_DAY = 10;

    private final ReportRepository reportRepository;
    private final ChatRepository chatRepository;
    private final UserRepository userRepository;
    private final AuditRepository auditRepository;
    private final MachineService machineService;
    private final AdminService adminService;
    private final ContentService contentService;
    private final NotificationService notifications;

    public ReportService(
            ReportRepository reportRepository,
            ChatRepository chatRepository,
            UserRepository userRepository,
            AuditRepository auditRepository,
            MachineService machineService,
            AdminService adminService,
            ContentService contentService,
            NotificationService notifications
    ) {
        this.reportRepository = reportRepository;
        this.chatRepository = chatRepository;
        this.userRepository = userRepository;
        this.auditRepository = auditRepository;
        this.machineService = machineService;
        this.adminService = adminService;
        this.contentService = contentService;
        this.notifications = notifications;
    }

    /** Only what this user can see in the app. Also for a suspended user, who can still have running work. */
    @Transactional
    public void report(Long userId, CreateReport request) {
        userRepository.findById(userId).filter(User::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "This account cannot do that"));
        if (reportRepository.countInLastDay(userId) >= MAX_PER_DAY) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many reports. Try again tomorrow.");
        }
        Reported reported = findTarget(userId, request)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "This is no longer there"));
        if (reported.userId().equals(userId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot report yourself");
        }
        String note = request.note() == null || request.note().isBlank() ? null : request.note().trim();
        if (!reportRepository.create(userId, request, note, reported)) {
            throw new ApiException(HttpStatus.CONFLICT, "You have already reported this");
        }
    }

    private Optional<Reported> findTarget(Long userId, CreateReport request) {
        Long id = request.targetId();
        if (request.target() == ReportTarget.CHAT) {
            return chatRepository.findParticipant(id, userId)
                    .map(other -> new Reported(other.otherId(), reportRepository.copyChat(id)));
        }
        if (request.target() == ReportTarget.MACHINE) {
            machineService.get(userId, id);
        }
        return reportRepository.findTarget(userId, request.target(), id);
    }

    public Page<ReportRow> getReports(Boolean open, ReportTarget target, int page) {
        return reportRepository.find(open, target, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public ReportDetails getReport(Long id) {
        Case report = find(id);
        Boolean hidden = contentKind(report.target())
                .flatMap(kind -> contentService.isHidden(kind, report.targetId())).orElse(null);
        return reportRepository.findDetails(id, hidden).orElseThrow(ReportService::notFound);
    }

    /** A private chat is only shown on purpose, and every look at it is kept in the audit log. */
    @Transactional
    public ReportedChat readChat(Long adminId, Long id) {
        if (find(id).target() != ReportTarget.CHAT) {
            throw notFound();
        }
        auditRepository.save(adminId, AuditAction.READ_CHAT, AuditRepository.REPORT, id, "Opened the reported chat", null, null);
        String messages = reportRepository.findSnapshot(id);
        return new ReportedChat(messages == null ? "[]" : messages);
    }

    /** One decision closes every open report about the same thing. */
    @Transactional
    public ReportDetails decide(Long adminId, Long id, DecideReport request) {
        Case report = find(id);
        String reason = request.reason().trim();
        // First, so that a second admin waits here and changes nothing.
        List<Long> reporters = reportRepository.close(report, request.decision().status(), reason, adminId);
        if (!"OPEN".equals(report.status()) || reporters.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "This report is already closed");
        }
        switch (request.decision()) {
            case DISMISS -> { }
            case HIDE -> {
                ContentKind kind = contentKind(report.target())
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "This cannot be hidden"));
                // Hidden since then in another way is fine too.
                if (!contentService.isHidden(kind, report.targetId()).orElseThrow(ReportService::notFound)) {
                    contentService.hide(adminId, kind, report.targetId(), reason);
                }
            }
            case WARN -> adminService.warn(adminId, reported(report), reason);
            case SUSPEND -> adminService.suspend(adminId, reported(report), reason);
        }
        reporters.stream().filter(Objects::nonNull).distinct()
                .forEach(reporter -> notifications.notify(reporter, Type.REPORT_CLOSED, "", reporter));
        auditRepository.save(adminId, AuditAction.CLOSE_REPORT, AuditRepository.REPORT, id, reason,
                Map.of("status", "OPEN"), Map.of("status", request.decision().status(), "reports", reporters.size()));
        return getReport(id);
    }

    private static Long reported(Case report) {
        if (report.reportedId() == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "This user has deleted the account");
        }
        return report.reportedId();
    }

    /** Empty for users and chats, which cannot be hidden. */
    private static Optional<ContentKind> contentKind(ReportTarget target) {
        return switch (target) {
            case GIG -> Optional.of(ContentKind.GIG);
            case JOB_POST -> Optional.of(ContentKind.JOB_POST);
            case MACHINE -> Optional.of(ContentKind.MACHINE);
            case REVIEW -> Optional.of(ContentKind.REVIEW);
            case USER, CHAT -> Optional.empty();
        };
    }

    private Case find(Long id) {
        return reportRepository.findCase(id).orElseThrow(ReportService::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Not found");
    }
}
