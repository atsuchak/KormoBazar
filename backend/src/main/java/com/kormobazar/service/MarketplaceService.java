package com.kormobazar.service;

import com.kormobazar.dto.MarketplaceResponse;
import com.kormobazar.dto.WorkerProfileResponse;
import com.kormobazar.dto.WorkerProfileResponse.BusyTime;
import com.kormobazar.dto.WorkerResponses.Gig;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.repository.MarketplaceRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkerRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Service layer for loading public labor marketplace listings. */
@Service
public class MarketplaceService {

    private static final int DEFAULT_LIMIT = 50;

    private final MarketplaceRepository marketplaceRepository;
    private final WorkerRepository workerRepository;
    private final UserRepository userRepository;

    public MarketplaceService(
            MarketplaceRepository marketplaceRepository, WorkerRepository workerRepository, UserRepository userRepository) {
        this.marketplaceRepository = marketplaceRepository;
        this.workerRepository = workerRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public MarketplaceResponse getMarketplace(String query) {
        String normalized = query == null ? "" : query.trim();
        return new MarketplaceResponse(marketplaceRepository.fetchLaborListings(normalized, DEFAULT_LIMIT));
    }

    public List<BusyTime> getBusyTimes(Long workerId) {
        return marketplaceRepository.findBusyTimes(workerId);
    }

    @Transactional(readOnly = true)
    public WorkerProfileResponse getWorkerProfile(String username) {
        return userRepository.findByUsername(username).map(User::getId)
                .flatMap(workerId -> marketplaceRepository.findWorkerProfile(
                        workerId, workerRepository.findGigs(workerId).stream().filter(Gig::active).toList()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Worker profile not found."));
    }
}
