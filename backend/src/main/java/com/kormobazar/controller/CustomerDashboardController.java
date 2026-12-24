package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.CustomerDashboardResponse.GigPage;
import com.kormobazar.dto.CustomerDashboardResponse.WorkerMap;
import com.kormobazar.dto.CustomerDashboardResponse;
import com.kormobazar.service.CustomerDashboardService;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoint behind the customer home. */
@RestController
@RequestMapping("/api/customer")
public class CustomerDashboardController {

    private static final int MAX_PAGE = 500;

    private final CustomerDashboardService dashboardService;

    public CustomerDashboardController(CustomerDashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<CustomerDashboardResponse> getDashboard(@CurrentUserId Long userId) {
        return ResponseEntity.ok(dashboardService.getDashboard(userId));
    }

    @GetMapping("/gigs")
    public GigPage getGigs(
            @CurrentUserId Long userId,
            @RequestParam(required = false) Long category,
            @RequestParam(defaultValue = "0") int page
    ) {
        return dashboardService.getGigs(userId, category, Math.clamp(page, 0, MAX_PAGE));
    }

    /** Without a point, the saved home location is the center. */
    @GetMapping("/workers/map")
    public WorkerMap getWorkerMap(
            @CurrentUserId Long userId,
            @RequestParam(required = false) @DecimalMin("-90") @DecimalMax("90") Double latitude,
            @RequestParam(required = false) @DecimalMin("-180") @DecimalMax("180") Double longitude
    ) {
        return dashboardService.getWorkerMap(userId, latitude, longitude);
    }
}
