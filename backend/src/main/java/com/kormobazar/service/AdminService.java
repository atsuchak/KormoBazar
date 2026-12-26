package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.AuditEntry;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.RecordKind;
import com.kormobazar.dto.AdminDtos.UserDetails;
import com.kormobazar.dto.AdminDtos.UserRecord;
import com.kormobazar.dto.AdminDtos.UserRow;
import com.kormobazar.dto.AdminDtos.UserStatus;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.AccountRepository;
import com.kormobazar.repository.AdminRepository;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.UserRepository;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** What admins see and decide about users. SecurityConfig lets only admins in. */
@Service
public class AdminService {

    private final UserRepository userRepository;
    private final AdminRepository adminRepository;
    private final AccountRepository accountRepository;
    private final AuditRepository auditRepository;
    private final SuspensionService suspensionService;
    private final NotificationService notifications;

    public AdminService(
            UserRepository userRepository,
            AdminRepository adminRepository,
            AccountRepository accountRepository,
            AuditRepository auditRepository,
            SuspensionService suspensionService,
            NotificationService notifications
    ) {
        this.userRepository = userRepository;
        this.adminRepository = adminRepository;
        this.accountRepository = accountRepository;
        this.auditRepository = auditRepository;
        this.suspensionService = suspensionService;
        this.notifications = notifications;
    }

    public Page<UserRow> getUsers(
            String query, UserRole role, UserStatus status, String sort, boolean ascending, int page) {
        return adminRepository.findUsers(
                query, role, status, sort, ascending, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public UserDetails getUser(Long userId) {
        return adminRepository.findUser(userId).orElseThrow(AdminService::notFound);
    }

    public Page<UserRecord> getRecords(Long userId, RecordKind kind, int page) {
        return adminRepository.findRecords(userId, kind, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public Page<AuditEntry> getAudit(
            String admin, AuditAction action, String targetType, Long targetId, LocalDate from, LocalDate to, int page) {
        return auditRepository.find(
                admin, action, targetType, targetId, from, to, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    @Transactional
    public UserDetails warn(Long adminId, Long userId, String reason) {
        lockTarget(userId);
        String text = reason.trim();
        requireNew(adminId, AuditAction.WARN, userId, text);
        notifications.notify(userId, Type.ACCOUNT_WARNING, text, userId);
        auditRepository.save(adminId, AuditAction.WARN, AuditRepository.USER, userId, text, null, null);
        return getUser(userId);
    }

    /** Only admins see it. The text is the entry itself, so it cannot be changed later. */
    @Transactional
    public UserDetails addNote(Long adminId, Long userId, String note) {
        accountRepository.lock(userId);
        UserDetails user = getUser(userId);
        String text = note.trim();
        requireNew(adminId, AuditAction.NOTE, userId, text);
        auditRepository.save(adminId, AuditAction.NOTE, AuditRepository.USER, userId, text, null, null);
        return user;
    }

    /** Agreed work and rentals go on, everything else of this user ends now. */
    @Transactional
    public UserDetails suspend(Long adminId, Long userId, String reason) {
        User user = lockTarget(userId);
        String text = reason.trim();
        if (!adminRepository.suspend(userId, text)) {
            throw new ApiException(HttpStatus.CONFLICT, "This user is already suspended");
        }
        suspensionService.closeOpen(user);
        notifications.notify(userId, Type.ACCOUNT_SUSPENDED, text, userId);
        auditRepository.save(adminId, AuditAction.SUSPEND, AuditRepository.USER, userId, text,
                Map.of("status", UserStatus.ACTIVE), Map.of("status", UserStatus.SUSPENDED));
        return getUser(userId);
    }

    /** Gigs and machines are visible again. What was closed stays closed. */
    @Transactional
    public UserDetails endSuspension(Long adminId, Long userId, String reason) {
        lockTarget(userId);
        String text = reason.trim();
        String before = adminRepository.endSuspension(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This user is not suspended"));
        notifications.notify(userId, Type.SUSPENSION_ENDED, text, userId);
        auditRepository.save(adminId, AuditAction.END_SUSPENSION, AuditRepository.USER, userId, text,
                Map.of("status", UserStatus.SUSPENDED, "reason", before), Map.of("status", UserStatus.ACTIVE));
        return getUser(userId);
    }

    /** Admins are not a target, which includes the own account. */
    private User lockTarget(Long userId) {
        accountRepository.lock(userId);
        User user = userRepository.findById(userId).filter(User::isActive).orElseThrow(AdminService::notFound);
        if (user.getRole() == UserRole.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This is not possible for an admin");
        }
        return user;
    }

    private void requireNew(Long adminId, AuditAction action, Long userId, String text) {
        if (auditRepository.isRepeated(adminId, action, AuditRepository.USER, userId, text)) {
            throw new ApiException(HttpStatus.CONFLICT, "This was already saved a moment ago");
        }
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "User not found");
    }
}
