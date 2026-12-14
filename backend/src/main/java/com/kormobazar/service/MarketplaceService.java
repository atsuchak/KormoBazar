package com.kormobazar.service;

import com.kormobazar.dto.MarketplaceResponse;
import com.kormobazar.dto.WorkerProfileResponse;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.MarketplaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Service layer for loading public labor and equipment marketplace listings. */
@Service
public class MarketplaceService {

    private static final int DEFAULT_LIMIT = 50;

    private final MarketplaceRepository marketplaceRepository;

    public MarketplaceService(MarketplaceRepository marketplaceRepository) {
        this.marketplaceRepository = marketplaceRepository;
    }

    @Transactional(readOnly = true)
    public MarketplaceResponse getMarketplace(String query) {
        String normalized = query == null ? "" : query.trim();
        return new MarketplaceResponse(
                marketplaceRepository.fetchLaborListings(normalized, DEFAULT_LIMIT),
                marketplaceRepository.fetchEquipmentListings(normalized, DEFAULT_LIMIT)
        );
    }

    @Transactional(readOnly = true)
    public WorkerProfileResponse getWorkerProfile(Long workerId) {
        return marketplaceRepository.findWorkerProfile(workerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Worker profile not found."));
    }
}
