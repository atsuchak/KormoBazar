package com.kormobazar.controller;

import com.kormobazar.dto.CustomerDashboardResponse;
import com.kormobazar.service.CustomerDashboardService;
import jakarta.validation.constraints.Positive;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoint providing live customer dashboard metrics and marketplace previews. */
@RestController
@RequestMapping("/api/customer")
@Validated
public class CustomerDashboardController {

    private final CustomerDashboardService dashboardService;

    public CustomerDashboardController(CustomerDashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<CustomerDashboardResponse> getDashboard(
            @RequestParam @Positive Long userId
    ) {
        return ResponseEntity.ok(dashboardService.getDashboard(userId));
    }
}
