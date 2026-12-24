package com.kormobazar.controller;

import com.kormobazar.dto.MarketplaceResponse;
import com.kormobazar.dto.WorkerProfileResponse;
import com.kormobazar.dto.WorkerProfileResponse.BusyTime;
import com.kormobazar.service.MarketplaceService;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Marketplace listings are public. Worker details need a signed-in user, see SecurityConfig. */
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

    @GetMapping("/workers/{workerId}/busy")
    public List<BusyTime> getBusyTimes(@PathVariable @Positive Long workerId) {
        return marketplaceService.getBusyTimes(workerId);
    }
}
