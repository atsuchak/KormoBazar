package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.BookDaysRequest;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CreateWorkRequest;
import com.kormobazar.dto.WorkRequestResponse;
import com.kormobazar.dto.WorkerLocation;
import com.kormobazar.model.UserRole;
import com.kormobazar.service.WorkRequestService;
import com.kormobazar.service.WorkerLocationService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Customer side of live work requests. */
@RestController
@RequestMapping("/api/customer/work-requests")
public class WorkRequestController {

    private final WorkRequestService workRequestService;
    private final WorkerLocationService workerLocationService;

    public WorkRequestController(WorkRequestService workRequestService, WorkerLocationService workerLocationService) {
        this.workRequestService = workRequestService;
        this.workerLocationService = workerLocationService;
    }

    @GetMapping
    public List<WorkRequestResponse.Details> list(@CurrentUserId Long userId) {
        return workRequestService.getRequests(userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WorkRequestResponse create(@CurrentUserId Long userId, @Valid @RequestBody CreateWorkRequest request) {
        return workRequestService.create(userId, request);
    }

    /** Several days of one worker with one advance. Returns the booking to pay. */
    @PostMapping("/days")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkRequestResponse createDays(@CurrentUserId Long userId, @Valid @RequestBody BookDaysRequest request) {
        return workRequestService.createDays(userId, request);
    }

    @PostMapping("/{id}/confirm")
    public WorkRequestResponse confirm(@CurrentUserId Long userId, @PathVariable Long id) {
        return workRequestService.confirm(userId, id);
    }

    @PostMapping("/{id}/cancel")
    public WorkRequestResponse cancel(
            @CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody CancelRequest request) {
        return workRequestService.cancel(userId, id, request);
    }

    @GetMapping("/{id}/worker-location")
    public WorkerLocation getWorkerLocation(@CurrentUserId Long userId, @PathVariable Long id) {
        return workerLocationService.find(userId, id);
    }

    /** The booked time has come, but the worker has not started. */
    @PostMapping("/{id}/no-show")
    public WorkRequestResponse reportNoShow(@CurrentUserId Long userId, @PathVariable Long id) {
        return workRequestService.reportNoShow(userId, id);
    }

    @PostMapping("/{id}/complete")
    public WorkRequestResponse complete(@CurrentUserId Long userId, @PathVariable Long id) {
        return workRequestService.complete(userId, UserRole.CUSTOMER, id);
    }

    /** The answer when the worker says it is done but it is not. */
    @PostMapping("/{id}/not-complete")
    public WorkRequestResponse rejectCompletion(@CurrentUserId Long userId, @PathVariable Long id) {
        return workRequestService.rejectCompletion(userId, UserRole.CUSTOMER, id);
    }
}
