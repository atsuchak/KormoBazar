package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.Reason;
import com.kormobazar.dto.CaseDtos.AddCategory;
import com.kormobazar.dto.CaseDtos.AppealRow;
import com.kormobazar.dto.CaseDtos.CategoryRow;
import com.kormobazar.dto.CaseDtos.ContentKind;
import com.kormobazar.dto.CaseDtos.ContentRow;
import com.kormobazar.dto.CaseDtos.DamageDetails;
import com.kormobazar.dto.CaseDtos.DamageRow;
import com.kormobazar.dto.CaseDtos.DecideAppeal;
import com.kormobazar.dto.CaseDtos.DecideDamage;
import com.kormobazar.dto.CaseDtos.DecideDispute;
import com.kormobazar.dto.CaseDtos.DecideReport;
import com.kormobazar.dto.CaseDtos.DisputeDetails;
import com.kormobazar.dto.CaseDtos.DisputeRow;
import com.kormobazar.dto.CaseDtos.EditCategory;
import com.kormobazar.dto.CaseDtos.OwnerAppealDetails;
import com.kormobazar.dto.CaseDtos.OwnerAppealRow;
import com.kormobazar.dto.CaseDtos.ReportDetails;
import com.kormobazar.dto.CaseDtos.ReportRow;
import com.kormobazar.dto.CaseDtos.ReportTarget;
import com.kormobazar.dto.CaseDtos.ReportedChat;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.service.AppealService;
import com.kormobazar.service.ContentService;
import com.kormobazar.service.DamageService;
import com.kormobazar.service.DisputeService;
import com.kormobazar.service.OwnerAppealService;
import com.kormobazar.service.ReportService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Reports, disputes, appeals, damage, hidden content and categories in the admin panel.
 * SecurityConfig checks the role in the database before any of this runs.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminCaseController {

    private static final int MAX_PAGE = 100_000;
    private static final MessageResponse SAVED = new MessageResponse("Saved");

    private final ReportService reportService;
    private final DisputeService disputeService;
    private final AppealService appealService;
    private final ContentService contentService;
    private final DamageService damageService;
    private final OwnerAppealService ownerAppealService;

    public AdminCaseController(
            ReportService reportService, DisputeService disputeService, AppealService appealService,
            ContentService contentService, DamageService damageService, OwnerAppealService ownerAppealService) {
        this.reportService = reportService;
        this.disputeService = disputeService;
        this.appealService = appealService;
        this.contentService = contentService;
        this.damageService = damageService;
        this.ownerAppealService = ownerAppealService;
    }

    /** @param open left out means all of them */
    @GetMapping("/reports")
    public Page<ReportRow> getReports(
            @RequestParam(required = false) Boolean open,
            @RequestParam(required = false) ReportTarget target,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page
    ) {
        return reportService.getReports(open, target, page);
    }

    @GetMapping("/reports/{id}")
    public ReportDetails getReport(@PathVariable Long id) {
        return reportService.getReport(id);
    }

    /** Not a GET, since it writes to the audit log. */
    @PostMapping("/reports/{id}/chat")
    public ReportedChat readChat(@CurrentUserId Long adminId, @PathVariable Long id) {
        return reportService.readChat(adminId, id);
    }

    @PostMapping("/reports/{id}/decide")
    public ReportDetails decideReport(
            @CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody DecideReport body) {
        return reportService.decide(adminId, id, body);
    }

    @GetMapping("/disputes")
    public Page<DisputeRow> getDisputes(
            @RequestParam(required = false) Boolean open,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page) {
        return disputeService.getDisputes(open, page);
    }

    @GetMapping("/disputes/{id}")
    public DisputeDetails getDispute(@PathVariable Long id) {
        return disputeService.getDispute(id);
    }

    /** Not a GET, since it writes to the audit log. */
    @PostMapping("/disputes/{id}/chat")
    public ReportedChat readWorkChat(@CurrentUserId Long adminId, @PathVariable Long id) {
        return disputeService.readChat(adminId, id);
    }

    @PostMapping("/disputes/{id}/decide")
    public DisputeDetails decideDispute(
            @CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody DecideDispute body) {
        return disputeService.decide(adminId, id, body);
    }

    @GetMapping("/appeals")
    public Page<AppealRow> getAppeals(
            @RequestParam(required = false) Boolean open,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page) {
        return appealService.getAppeals(open, page);
    }

    @PostMapping("/appeals/{id}/decide")
    public AppealRow decideAppeal(
            @CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody DecideAppeal body) {
        return appealService.decide(adminId, id, body);
    }

    @GetMapping("/damage-claims")
    public Page<DamageRow> getDamageClaims(
            @RequestParam(required = false) Boolean open,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page) {
        return damageService.getClaims(open, page);
    }

    @GetMapping("/damage-claims/{id}")
    public DamageDetails getDamageClaim(@PathVariable Long id) {
        return damageService.getClaim(id);
    }

    /** Not a GET, since it writes to the audit log. */
    @PostMapping("/damage-claims/{id}/chat")
    public ReportedChat readRentalChat(@CurrentUserId Long adminId, @PathVariable Long id) {
        return damageService.readChat(adminId, id);
    }

    @PostMapping("/damage-claims/{id}/decide")
    public DamageDetails decideDamage(
            @CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody DecideDamage body) {
        return damageService.decide(adminId, id, body);
    }

    @GetMapping("/owner-appeals")
    public Page<OwnerAppealRow> getOwnerAppeals(
            @RequestParam(required = false) Boolean open,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page) {
        return ownerAppealService.getAppeals(open, page);
    }

    @GetMapping("/owner-appeals/{id}")
    public OwnerAppealDetails getOwnerAppeal(@PathVariable Long id) {
        return ownerAppealService.getAppeal(id);
    }

    @PostMapping("/owner-appeals/{id}/decide")
    public OwnerAppealDetails decideOwnerAppeal(
            @CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody DecideAppeal body) {
        return ownerAppealService.decide(adminId, id, body);
    }

    @GetMapping("/content/{kind}")
    public Page<ContentRow> getContent(
            @PathVariable ContentKind kind,
            @RequestParam(defaultValue = "") @Size(max = 100) String q,
            @RequestParam(required = false) Boolean hidden,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page
    ) {
        return contentService.getContent(kind, q, hidden, page);
    }

    @PostMapping("/content/{kind}/{id}/hide")
    public MessageResponse hide(
            @CurrentUserId Long adminId, @PathVariable ContentKind kind, @PathVariable Long id,
            @Valid @RequestBody Reason body) {
        contentService.hide(adminId, kind, id, body.reason());
        return SAVED;
    }

    @PostMapping("/content/{kind}/{id}/show")
    public MessageResponse show(
            @CurrentUserId Long adminId, @PathVariable ContentKind kind, @PathVariable Long id,
            @Valid @RequestBody Reason body) {
        contentService.show(adminId, kind, id, body.reason());
        return SAVED;
    }

    /** With the number of uses. The plain names for a filter are in AdminBookingController. */
    @GetMapping("/categories/all")
    public List<CategoryRow> getCategories() {
        return contentService.getCategories();
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse addCategory(@CurrentUserId Long adminId, @Valid @RequestBody AddCategory body) {
        contentService.addCategory(adminId, body);
        return SAVED;
    }

    @PostMapping("/categories/{id}")
    public MessageResponse editCategory(
            @CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody EditCategory body) {
        contentService.editCategory(adminId, id, body);
        return SAVED;
    }
}
