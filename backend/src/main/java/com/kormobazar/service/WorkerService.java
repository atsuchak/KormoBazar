package com.kormobazar.service;

import com.kormobazar.config.MatchingSettings;
import com.kormobazar.dto.GigRequest;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.dto.PresenceRequest;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import com.kormobazar.dto.UpdateWorkerRequest;
import com.kormobazar.dto.WorkerResponses.Account;
import com.kormobazar.dto.WorkerResponses.BookingDetails;
import com.kormobazar.dto.WorkerResponses.Gig;
import com.kormobazar.dto.WorkerResponses.Home;
import com.kormobazar.dto.WorkerResponses.HotZone;
import com.kormobazar.dto.WorkerResponses.JobItem;
import com.kormobazar.dto.WorkerResponses.JobMap;
import com.kormobazar.dto.WorkerResponses.JobPage;
import com.kormobazar.dto.WorkerResponses.MapJob;
import com.kormobazar.dto.WorkerResponses.Overview;
import com.kormobazar.dto.WorkerResponses.WorkList;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.repository.WorkerRepository;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Worker app: presence, profile, own work and job applications. */
@Service
public class WorkerService {

    private static final int PAGE_SIZE = 20;
    private static final int HISTORY_LIMIT = 30;
    private static final int MAP_LIMIT = 200;
    private static final double METERS_PER_DEGREE = 111_200;

    private final UserRepository userRepository;
    private final WorkerRepository workerRepository;
    private final WorkRequestRepository workRequestRepository;
    private final ProfileService profileService;
    private final NotificationService notifications;
    private final MatchingSettings matching;

    public WorkerService(
            UserRepository userRepository,
            WorkerRepository workerRepository,
            WorkRequestRepository workRequestRepository,
            ProfileService profileService,
            NotificationService notifications,
            MatchingSettings matching
    ) {
        this.userRepository = userRepository;
        this.workerRepository = workerRepository;
        this.workRequestRepository = workRequestRepository;
        this.profileService = profileService;
        this.notifications = notifications;
        this.matching = matching;
    }

    /** The app polls this while the worker is online, so it also marks them as reachable. */
    @Transactional
    public Home getHome(Long workerId) {
        User worker = requireWorker(workerId);
        workerRepository.markSeen(workerId);
        return new Home(
                workerRepository.isOnline(workerId),
                isReady(worker),
                worker.getSuspensionReason(),
                workerRepository.findIncomingRequest(workerId).orElse(null),
                workerRepository.findCurrentWork(workerId).orElse(null)
        );
    }

    @Transactional
    public Home setPresence(Long workerId, PresenceRequest request) {
        User worker = requireWorker(workerId);
        if (!request.online()) {
            workerRepository.goOffline(workerId);
            workRequestRepository.closePendingFor(workerId);
            return getHome(workerId);
        }
        requireNotSuspended(workerId);
        if (!isReady(worker)) {
            throw new ApiException(HttpStatus.CONFLICT, "Add your phone number and kind of work first");
        }
        boolean hasPoint = request.latitude() != null && request.longitude() != null;
        if (!workerRepository.goOnline(
                workerId, hasPoint ? request.latitude() : null, hasPoint ? request.longitude() : null)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Location is needed to go online");
        }
        return getHome(workerId);
    }

    @Transactional(readOnly = true)
    public Account getAccount(Long workerId) {
        requireWorker(workerId);
        return new Account(
                profileService.getProfile(workerId),
                workerRepository.findLaborCategories(),
                workerRepository.findSkillIds(workerId),
                workerRepository.findDetails(workerId).orElse(null)
        );
    }

    @Transactional
    public Account updateAccount(Long workerId, UpdateWorkerRequest request) {
        requireWorker(workerId);
        if (request.personal().phone() == null || request.personal().phone().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Phone number is required");
        }
        profileService.updateProfile(workerId, request.personal());
        workerRepository.saveDetails(workerId, request);
        if (workerRepository.replaceSkills(workerId, request.skillIds()) != request.skillIds().size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown kind of work");
        }
        return getAccount(workerId);
    }

    @Transactional(readOnly = true)
    public JobPage getJobs(Long workerId, Long categoryId, boolean hideApplied, int page) {
        requireWorker(workerId);
        // One extra row tells whether there is a next page.
        List<JobItem> rows = workerRepository.findJobs(
                workerId, categoryId, hideApplied, PAGE_SIZE + 1, page * PAGE_SIZE);
        return new JobPage(rows.stream().limit(PAGE_SIZE).toList(), rows.size() > PAGE_SIZE);
    }

    @Transactional(readOnly = true)
    public JobMap getJobMap(Long workerId, Double latitude, Double longitude) {
        requireWorker(workerId);
        GeoPoint center = latitude != null && longitude != null
                ? new GeoPoint(latitude, longitude)
                : workerRepository.findLocation(workerId)
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Location is needed to show the map"));
        List<MapJob> jobs = workerRepository.findJobsNear(workerId, center, matching.get().radiusMaxKm(), MAP_LIMIT);
        return new JobMap(center, jobs, findHotZones(jobs));
    }

    /** Takes the busiest spot first, then looks for the next one among the jobs that are left. */
    private List<HotZone> findHotZones(List<MapJob> jobs) {
        List<HotZone> zones = new ArrayList<>();
        List<MapJob> left = new ArrayList<>(jobs);
        while (true) {
            MapJob center = null;
            List<MapJob> busiest = List.of();
            for (MapJob candidate : left) {
                List<MapJob> near = left.stream()
                        .filter(other -> metersBetween(candidate, other) <= matching.get().hotZoneRadiusMeters())
                        .toList();
                if (near.size() > busiest.size()) {
                    center = candidate;
                    busiest = near;
                }
            }
            if (center == null || busiest.size() < matching.get().hotZoneMinJobs()) {
                return zones;
            }
            zones.add(new HotZone(
                    center.latitude(), center.longitude(), matching.get().hotZoneRadiusMeters(), busiest.size()));
            left.removeAll(busiest);
        }
    }

    /** Flat-earth distance, exact enough within one city. */
    private static double metersBetween(MapJob a, MapJob b) {
        double north = a.latitude() - b.latitude();
        double east = (a.longitude() - b.longitude()) * Math.cos(Math.toRadians(a.latitude()));
        return Math.hypot(north, east) * METERS_PER_DEGREE;
    }

    @Transactional(readOnly = true)
    public Overview getOverview(Long workerId) {
        requireWorker(workerId);
        return workerRepository.findOverview(workerId);
    }

    @Transactional(readOnly = true)
    public List<Gig> getGigs(Long workerId) {
        requireWorker(workerId);
        return workerRepository.findGigs(workerId);
    }

    @Transactional
    public Gig createGig(Long workerId, GigRequest request) {
        if (!isReady(requireNotSuspended(workerId))) {
            throw new ApiException(HttpStatus.PRECONDITION_FAILED, "Add your phone number and kind of work first");
        }
        Long gigId = workerRepository.createGig(workerId, request)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown kind of work"));
        return findGig(workerId, gigId);
    }

    @Transactional
    public Gig updateGig(Long workerId, Long gigId, GigRequest request) {
        requireNotSuspended(workerId);
        findGig(workerId, gigId);
        if (!workerRepository.updateGig(workerId, gigId, request)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown kind of work");
        }
        return findGig(workerId, gigId);
    }

    /** Returns what is left. Bookings made from the service stay, they keep their own price and kind of work. */
    @Transactional
    public List<Gig> deleteGig(Long workerId, Long gigId) {
        requireWorker(workerId);
        if (!workerRepository.deleteGig(workerId, gigId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Service not found");
        }
        return workerRepository.findGigs(workerId);
    }

    private Gig findGig(Long workerId, Long gigId) {
        return workerRepository.findGig(workerId, gigId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Service not found"));
    }

    @Transactional
    public void apply(Long workerId, Long jobId) {
        User worker = requireNotSuspended(workerId);
        if (!isReady(worker)) {
            throw new ApiException(HttpStatus.PRECONDITION_FAILED, "Add your phone number and kind of work first");
        }
        Long customerId = workerRepository.findOpenJobCustomer(jobId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This job is no longer open"));
        if (workerRepository.apply(workerId, jobId)) {
            notifications.notify(customerId, Type.NEW_APPLICATION, worker.getFullName(), jobId);
        }
    }

    @Transactional(readOnly = true)
    public WorkList getWork(Long workerId) {
        requireWorker(workerId);
        return new WorkList(
                workerRepository.findWork(workerId, HISTORY_LIMIT),
                workerRepository.findApplications(workerId, HISTORY_LIMIT)
        );
    }

    @Transactional(readOnly = true)
    public BookingDetails getBooking(Long workerId, Long requestId) {
        requireWorker(workerId);
        return workerRepository.findBooking(workerId, requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
    }

    private boolean isReady(User worker) {
        return worker.getPhone() != null && workerRepository.hasSkills(worker.getId());
    }

    private User requireNotSuspended(Long userId) {
        return WorkRequestService.requireNotSuspended(userRepository, userId, UserRole.WORKER);
    }

    private User requireWorker(Long userId) {
        return WorkRequestService.requireActive(userRepository, userId, UserRole.WORKER);
    }
}
