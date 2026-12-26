package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.CaseDtos.CreateAppeal;
import com.kormobazar.dto.CaseDtos.CreateReport;
import com.kormobazar.dto.CaseDtos.MyAppeal;
import com.kormobazar.dto.CaseDtos.Statement;
import com.kormobazar.dto.MachineDtos.MyMachines;
import com.kormobazar.dto.MachineDtos.Rental;
import com.kormobazar.dto.MachineDtos.ReportDamage;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.service.AppealService;
import com.kormobazar.service.DamageService;
import com.kormobazar.service.DisputeService;
import com.kormobazar.service.OwnerAppealService;
import com.kormobazar.service.ReportService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** What customers and workers ask an admin to look at. */
@RestController
@RequestMapping("/api")
public class CaseController {

    private final ReportService reportService;
    private final DisputeService disputeService;
    private final AppealService appealService;
    private final DamageService damageService;
    private final OwnerAppealService ownerAppealService;

    public CaseController(
            ReportService reportService, DisputeService disputeService, AppealService appealService, DamageService damageService,
            OwnerAppealService ownerAppealService) {
        this.reportService = reportService;
        this.disputeService = disputeService;
        this.appealService = appealService;
        this.damageService = damageService;
        this.ownerAppealService = ownerAppealService;
    }

    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse report(@CurrentUserId Long userId, @Valid @RequestBody CreateReport request) {
        reportService.report(userId, request);
        return new MessageResponse("Thank you, we will look at it");
    }

    /** Opens the dispute, or adds the statement of the other side to it. */
    @PostMapping("/work-requests/{id}/dispute")
    public MessageResponse dispute(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody Statement request) {
        disputeService.say(userId, id, request.text());
        return new MessageResponse("We will look at it");
    }

    @GetMapping("/appeals")
    public MyAppeal getAppeal(
            @CurrentUserId Long userId, @RequestParam(required = false) Long requestId,
            @RequestParam(required = false) Long rentalId) {
        return appealService.getMine(userId, requestId, rentalId);
    }

    @PostMapping("/appeals")
    @ResponseStatus(HttpStatus.CREATED)
    public MyAppeal appeal(@CurrentUserId Long userId, @Valid @RequestBody CreateAppeal request) {
        return appealService.create(userId, request);
    }

    /** The owner says that the machine came back damaged. */
    @PostMapping("/rentals/{id}/damage")
    public Rental reportDamage(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody ReportDamage request) {
        return damageService.report(userId, id, request.text(), request.amount());
    }

    /** What the renter says about it. */
    @PostMapping("/rentals/{id}/damage/statement")
    public Rental answerDamage(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody Statement request) {
        return damageService.answer(userId, id, request.text());
    }

    /** Of an owner who may no longer rent out machines. */
    @PostMapping("/owner-appeals")
    @ResponseStatus(HttpStatus.CREATED)
    public MyMachines appealAgainstBlock(@CurrentUserId Long userId, @Valid @RequestBody Statement request) {
        return ownerAppealService.create(userId, request.text());
    }
}
