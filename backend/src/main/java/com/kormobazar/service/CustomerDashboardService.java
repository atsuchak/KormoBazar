package com.kormobazar.service;

import com.kormobazar.config.MatchingSettings;
import com.kormobazar.dto.CustomerDashboardResponse.ChecklistItem;
import com.kormobazar.dto.CustomerDashboardResponse.GigCard;
import com.kormobazar.dto.CustomerDashboardResponse.GigPage;
import com.kormobazar.dto.CustomerDashboardResponse.ProfileSummary;
import com.kormobazar.dto.CustomerDashboardResponse.WorkerMap;
import com.kormobazar.dto.CustomerDashboardResponse;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.CustomerDashboardRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkerRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Customer home: the profile, services workers have posted and workers nearby. */
@Service
public class CustomerDashboardService {

    private static final int PAGE_SIZE = 12;
    private static final int MAP_LIMIT = 200;

    private final UserRepository userRepository;
    private final CustomerDashboardRepository dashboardRepository;
    private final WorkerRepository workerRepository;
    private final MatchingSettings matching;

    public CustomerDashboardService(
            UserRepository userRepository,
            CustomerDashboardRepository dashboardRepository,
            WorkerRepository workerRepository,
            MatchingSettings matching
    ) {
        this.userRepository = userRepository;
        this.dashboardRepository = dashboardRepository;
        this.workerRepository = workerRepository;
        this.matching = matching;
    }

    @Transactional(readOnly = true)
    public CustomerDashboardResponse getDashboard(Long userId) {
        User user = WorkRequestService.requireActive(userRepository, userId, UserRole.CUSTOMER);

        return new CustomerDashboardResponse(
                new ProfileSummary(
                        user.getFullName(),
                        user.getPhone(),
                        user.getProfileImageUrl(),
                        user.getAddress(),
                        workerRepository.findLocation(userId).orElse(null)
                ),
                workerRepository.findLaborCategories(),
                matching.get().advanceAmount(),
                matching.get().holdMinutes(),
                user.getSuspensionReason()
        );
    }

    @Transactional(readOnly = true)
    public GigPage getGigs(Long customerId, Long categoryId, int page) {
        WorkRequestService.requireActive(userRepository, customerId, UserRole.CUSTOMER);
        // One extra row tells whether there is a next page.
        List<GigCard> rows = dashboardRepository.findGigs(customerId, categoryId, PAGE_SIZE + 1, page * PAGE_SIZE);
        return new GigPage(rows.stream().limit(PAGE_SIZE).toList(), rows.size() > PAGE_SIZE);
    }

    @Transactional(readOnly = true)
    public WorkerMap getWorkerMap(Long customerId, Double latitude, Double longitude) {
        WorkRequestService.requireActive(userRepository, customerId, UserRole.CUSTOMER);
        GeoPoint center = latitude != null && longitude != null
                ? new GeoPoint(latitude, longitude)
                : workerRepository.findLocation(customerId)
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Location is needed to show the map"));
        int radiusKm = matching.get().radiusMaxKm();
        return new WorkerMap(center, radiusKm, dashboardRepository.findWorkersNear(center, radiusKm, MAP_LIMIT));
    }

    public static List<ChecklistItem> buildChecklist(User user) {
        boolean hasName = user.getFullName() != null && !user.getFullName().isBlank();
        boolean hasEmail = user.getEmail() != null && !user.getEmail().isBlank();
        boolean hasPhone = user.getPhone() != null && !user.getPhone().isBlank();
        boolean hasVerifiedAddress =
                user.getAddress() != null && !user.getAddress().isBlank() && user.isAddressVerified();

        return List.of(
                new ChecklistItem("full_name", 15, hasName),
                new ChecklistItem("email", 10, hasEmail),
                new ChecklistItem("email_verified", 20, user.isEmailVerified()),
                new ChecklistItem("phone", 15, hasPhone),
                new ChecklistItem("address_verified", 20, hasVerifiedAddress),
                new ChecklistItem("nid_verified", 20, user.isNidVerified())
        );
    }
}
