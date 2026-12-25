package com.kormobazar.service;

import com.kormobazar.dto.StartRequest;
import com.kormobazar.dto.WorkerLocation;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkRequestRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Shows the customer of a booking where the worker is, from an hour before the booked time until the work starts. */
@Service
public class WorkerLocationService {

    private static final Duration KEPT = Duration.ofHours(1);

    // Never written to the database, only the last place counts.
    // shortcut: places live in this process only, move them to shared storage when running several instances.
    private final Map<Long, Seen> seenByRequest = new ConcurrentHashMap<>();
    private final UserRepository userRepository;
    private final WorkRequestRepository workRequestRepository;

    public WorkerLocationService(UserRepository userRepository, WorkRequestRepository workRequestRepository) {
        this.userRepository = userRepository;
        this.workRequestRepository = workRequestRepository;
    }

    public WorkerLocation share(Long workerId, Long requestId, StartRequest at) {
        requireOnTheWay(workerId, UserRole.WORKER, requestId);
        Instant now = Instant.now();
        seenByRequest.values().removeIf(seen -> seen.at().isBefore(now.minus(KEPT)));
        seenByRequest.put(requestId, new Seen(at.latitude(), at.longitude(), now));
        return new WorkerLocation(at.latitude(), at.longitude(), 0L);
    }

    public WorkerLocation find(Long customerId, Long requestId) {
        requireOnTheWay(customerId, UserRole.CUSTOMER, requestId);
        Seen seen = seenByRequest.get(requestId);
        return seen == null
                ? new WorkerLocation(null, null, null)
                : new WorkerLocation(
                        seen.latitude(), seen.longitude(), Duration.between(seen.at(), Instant.now()).toSeconds());
    }

    private void requireOnTheWay(Long userId, UserRole role, Long requestId) {
        WorkRequestService.requireActive(userRepository, userId, role);
        if (!workRequestRepository.isOnTheWay(requestId, userId, role)) {
            throw new ApiException(HttpStatus.CONFLICT, "The location is not shared for this work now");
        }
    }

    private record Seen(double latitude, double longitude, Instant at) {}
}
