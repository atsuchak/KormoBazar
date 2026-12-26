package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.AuditEntry;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.Reason;
import com.kormobazar.dto.AdminDtos.RecordKind;
import com.kormobazar.dto.AdminDtos.UserDetails;
import com.kormobazar.dto.AdminDtos.UserRecord;
import com.kormobazar.dto.AdminDtos.UserRow;
import com.kormobazar.dto.AdminDtos.UserStatus;
import com.kormobazar.model.UserRole;
import com.kormobazar.service.AdminService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Admin panel. SecurityConfig checks the role in the database before any of this runs. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private static final int MAX_PAGE = 100_000;

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/users")
    public Page<UserRow> getUsers(
            @RequestParam(defaultValue = "") @Size(max = 100) String q,
            @RequestParam(required = false) UserRole role,
            @RequestParam(required = false) UserStatus status,
            @RequestParam(defaultValue = "joined") String sort,
            @RequestParam(defaultValue = "false") boolean asc,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page
    ) {
        return adminService.getUsers(q, role, status, sort, asc, page);
    }

    @GetMapping("/users/{id}")
    public UserDetails getUser(@PathVariable Long id) {
        return adminService.getUser(id);
    }

    @GetMapping("/users/{id}/records")
    public Page<UserRecord> getRecords(
            @PathVariable Long id,
            @RequestParam RecordKind kind,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page
    ) {
        return adminService.getRecords(id, kind, page);
    }

    @PostMapping("/users/{id}/warn")
    public UserDetails warn(@CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody Reason body) {
        return adminService.warn(adminId, id, body.reason());
    }

    @PostMapping("/users/{id}/suspend")
    public UserDetails suspend(@CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody Reason body) {
        return adminService.suspend(adminId, id, body.reason());
    }

    @PostMapping("/users/{id}/unsuspend")
    public UserDetails endSuspension(@CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody Reason body) {
        return adminService.endSuspension(adminId, id, body.reason());
    }

    @PostMapping("/users/{id}/notes")
    public UserDetails addNote(@CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody Reason body) {
        return adminService.addNote(adminId, id, body.reason());
    }

    @GetMapping("/audit")
    public Page<AuditEntry> getAudit(
            @RequestParam(defaultValue = "") @Size(max = 100) String admin,
            @RequestParam(required = false) AuditAction action,
            @RequestParam(required = false) @Size(max = 30) String targetType,
            @RequestParam(required = false) Long targetId,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page
    ) {
        return adminService.getAudit(admin, action, targetType, targetId, from, to, page);
    }
}
