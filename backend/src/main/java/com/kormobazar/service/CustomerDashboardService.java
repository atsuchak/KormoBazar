package com.kormobazar.service;

import com.kormobazar.dto.CustomerDashboardResponse;
import com.kormobazar.dto.CustomerDashboardResponse.ChecklistItem;
import com.kormobazar.dto.CustomerDashboardResponse.DashboardStats;
import com.kormobazar.dto.CustomerDashboardResponse.MarketplacePreview;
import com.kormobazar.dto.CustomerDashboardResponse.ProfileSummary;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.repository.CustomerDashboardRepository;
import com.kormobazar.repository.UserRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Builds customer dashboard summary from live PostgreSQL records. */
@Service
public class CustomerDashboardService {

    private static final int PREVIEW_LIMIT = 6;

    private final UserRepository userRepository;
    private final CustomerDashboardRepository dashboardRepository;

    public CustomerDashboardService(
            UserRepository userRepository,
            CustomerDashboardRepository dashboardRepository
    ) {
        this.userRepository = userRepository;
        this.dashboardRepository = dashboardRepository;
    }

    @Transactional(readOnly = true)
    public CustomerDashboardResponse getDashboard(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account is currently inactive");
        }

        ProfileSummary profile = buildProfileSummary(user);
        DashboardStats stats = dashboardRepository.fetchStats(userId);
        var recentBookings = dashboardRepository.fetchRecentBookings(userId, PREVIEW_LIMIT);
        var preview = new MarketplacePreview(
                dashboardRepository.fetchAvailableWorkers(PREVIEW_LIMIT),
                dashboardRepository.fetchAvailableMachines(PREVIEW_LIMIT),
                dashboardRepository.fetchAvailableServices(PREVIEW_LIMIT)
        );

        return new CustomerDashboardResponse(profile, stats, recentBookings, preview);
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

    private static ProfileSummary buildProfileSummary(User user) {
        return new ProfileSummary(
                user.getId(),
                user.getFullName(),
                user.getUsername(),
                user.getEmail(),
                user.getPhone(),
                user.getAddress(),
                user.getProfileImageUrl(),
                user.getRole(),
                user.isProfileCompleted(),
                user.getProfileCompletionPercentage(),
                buildChecklist(user)
        );
    }
}
