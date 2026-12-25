package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.GigRequest;
import com.kormobazar.dto.StartRequest;
import com.kormobazar.dto.WorkerLocation;
import com.kormobazar.dto.PresenceRequest;
import com.kormobazar.dto.UpdateWorkerRequest;
import com.kormobazar.dto.WorkerResponses.Account;
import com.kormobazar.dto.WorkerResponses.BookingDetails;
import com.kormobazar.dto.WorkerResponses.Gig;
import com.kormobazar.dto.WorkerResponses.Home;
import com.kormobazar.dto.WorkerResponses.JobMap;
import com.kormobazar.dto.WorkerResponses.JobPage;
import com.kormobazar.dto.WorkerResponses.Overview;
import com.kormobazar.dto.WorkerResponses.WorkList;
import com.kormobazar.model.UserRole;
import com.kormobazar.service.WorkRequestService;
import com.kormobazar.service.WorkerLocationService;
import com.kormobazar.service.WorkerService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints for the worker app. */
@RestController
@RequestMapping("/api/worker")
public class WorkerController {

    private static final int MAX_PAGE = 500;

    private final WorkerService workerService;
    private final WorkRequestService workRequestService;
    private final WorkerLocationService workerLocationService;

    public WorkerController(
            WorkerService workerService,
            WorkRequestService workRequestService,
            WorkerLocationService workerLocationService
    ) {
        this.workerService = workerService;
        this.workRequestService = workRequestService;
        this.workerLocationService = workerLocationService;
    }

    @GetMapping("/home")
    public Home getHome(@CurrentUserId Long userId) {
        return workerService.getHome(userId);
    }

    @PutMapping("/presence")
    public Home setPresence(@CurrentUserId Long userId, @Valid @RequestBody PresenceRequest request) {
        return workerService.setPresence(userId, request);
    }

    @PostMapping("/requests/{id}/accept")
    public Home accept(@CurrentUserId Long userId, @PathVariable Long id) {
        workRequestService.accept(userId, id);
        return workerService.getHome(userId);
    }

    @PostMapping("/requests/{id}/decline")
    public Home decline(@CurrentUserId Long userId, @PathVariable Long id) {
        workRequestService.decline(userId, id);
        return workerService.getHome(userId);
    }

    @GetMapping("/bookings/{id}")
    public BookingDetails getBooking(@CurrentUserId Long userId, @PathVariable Long id) {
        return workerService.getBooking(userId, id);
    }

    /** Sent every few seconds on the way, so the customer sees the worker coming. */
    @PostMapping("/bookings/{id}/location")
    public WorkerLocation shareLocation(
            @CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody StartRequest request) {
        return workerLocationService.share(userId, id, request);
    }

    /** Says that the worker is there and starts now. */
    @PostMapping("/bookings/{id}/start")
    public WorkList start(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody StartRequest request) {
        workRequestService.start(userId, id, request);
        return workerService.getWork(userId);
    }

    /** Says that the work is done. It is over once the customer says so too. */
    @PostMapping("/bookings/{id}/complete")
    public WorkList complete(@CurrentUserId Long userId, @PathVariable Long id) {
        workRequestService.complete(userId, UserRole.WORKER, id);
        return workerService.getWork(userId);
    }

    /** The answer when the customer says it is done but it is not. */
    @PostMapping("/bookings/{id}/not-complete")
    public WorkList rejectCompletion(@CurrentUserId Long userId, @PathVariable Long id) {
        workRequestService.rejectCompletion(userId, UserRole.WORKER, id);
        return workerService.getWork(userId);
    }

    /** Gives up confirmed work. */
    @PostMapping("/bookings/{id}/cancel")
    public WorkList cancelBooking(
            @CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody CancelRequest request) {
        workRequestService.cancelByWorker(userId, id, request);
        return workerService.getWork(userId);
    }

    /** Answers to a booking made directly with this worker. */
    @PostMapping("/bookings/{id}/accept")
    public WorkList acceptBooking(@CurrentUserId Long userId, @PathVariable Long id) {
        workRequestService.acceptBooking(userId, id);
        return workerService.getWork(userId);
    }

    @PostMapping("/bookings/{id}/decline")
    public WorkList declineBooking(@CurrentUserId Long userId, @PathVariable Long id) {
        workRequestService.declineBooking(userId, id);
        return workerService.getWork(userId);
    }

    @GetMapping("/profile")
    public Account getAccount(@CurrentUserId Long userId) {
        return workerService.getAccount(userId);
    }

    @PutMapping("/profile")
    public Account updateAccount(@CurrentUserId Long userId, @Valid @RequestBody UpdateWorkerRequest request) {
        return workerService.updateAccount(userId, request);
    }

    @GetMapping("/jobs")
    public JobPage getJobs(
            @CurrentUserId Long userId,
            @RequestParam(required = false) Long category,
            @RequestParam(defaultValue = "false") boolean hideApplied,
            @RequestParam(defaultValue = "0") int page
    ) {
        return workerService.getJobs(userId, category, hideApplied, Math.clamp(page, 0, MAX_PAGE));
    }

    /** Without a point, the worker's online or saved location is the center. */
    @GetMapping("/jobs/map")
    public JobMap getJobMap(
            @CurrentUserId Long userId,
            @RequestParam(required = false) @DecimalMin("-90") @DecimalMax("90") Double latitude,
            @RequestParam(required = false) @DecimalMin("-180") @DecimalMax("180") Double longitude
    ) {
        return workerService.getJobMap(userId, latitude, longitude);
    }

    @GetMapping("/overview")
    public Overview getOverview(@CurrentUserId Long userId) {
        return workerService.getOverview(userId);
    }

    @GetMapping("/gigs")
    public List<Gig> getGigs(@CurrentUserId Long userId) {
        return workerService.getGigs(userId);
    }

    @PostMapping("/gigs")
    @ResponseStatus(HttpStatus.CREATED)
    public Gig createGig(@CurrentUserId Long userId, @Valid @RequestBody GigRequest request) {
        return workerService.createGig(userId, request);
    }

    @PutMapping("/gigs/{id}")
    public Gig updateGig(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody GigRequest request) {
        return workerService.updateGig(userId, id, request);
    }

    @DeleteMapping("/gigs/{id}")
    public List<Gig> deleteGig(@CurrentUserId Long userId, @PathVariable Long id) {
        return workerService.deleteGig(userId, id);
    }

    @PostMapping("/jobs/{id}/apply")
    public WorkList apply(@CurrentUserId Long userId, @PathVariable Long id) {
        workerService.apply(userId, id);
        return workerService.getWork(userId);
    }

    @GetMapping("/work")
    public WorkList getWork(@CurrentUserId Long userId) {
        return workerService.getWork(userId);
    }
}
