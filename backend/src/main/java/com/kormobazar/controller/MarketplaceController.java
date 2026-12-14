package com.kormobazar.controller;

import com.kormobazar.dto.MarketplaceResponse;
import com.kormobazar.dto.WorkerProfileResponse;
import com.kormobazar.service.MarketplaceService;
import jakarta.validation.constraints.Positive;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Public REST endpoint for browsing labor and equipment listings on the marketplace. */
@RestController
@RequestMapping("/api/marketplace")
@Validated
public class MarketplaceController {

    private final MarketplaceService marketplaceService;

    public MarketplaceController(MarketplaceService marketplaceService) {
        this.marketplaceService = marketplaceService;
    }

    @GetMapping
    public ResponseEntity<MarketplaceResponse> getMarketplace(
            @RequestParam(required = false) String q
    ) {
        return ResponseEntity.ok(marketplaceService.getMarketplace(q));
    }

    @GetMapping("/workers/{workerId}")
    public ResponseEntity<WorkerProfileResponse> getWorkerProfile(
            @PathVariable @Positive Long workerId
    ) {
        return ResponseEntity.ok(marketplaceService.getWorkerProfile(workerId));
    }
}
