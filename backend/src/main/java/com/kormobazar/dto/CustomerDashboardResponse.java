package com.kormobazar.dto;

import com.kormobazar.model.UserRole;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Aggregated payload for the customer dashboard view. */
public record CustomerDashboardResponse(
        ProfileSummary profile,
        DashboardStats stats,
        List<CustomerBookingSummary> recentBookings,
        MarketplacePreview marketplacePreview
) {

    public record ChecklistItem(String key, int weight, boolean completed) {}

    public record ProfileSummary(
            Long id,
            String fullName,
            String username,
            String email,
            String phone,
            String address,
            String profileImageUrl,
            UserRole role,
            boolean profileCompleted,
            int completionPercentage,
            List<ChecklistItem> checklist
    ) {}

    public record DashboardStats(
            long activeBookingsCount,
            long completedJobsCount,
            long totalPostsCount,
            BigDecimal escrowHeldAmount,
            long unreadNotificationsCount,
            long availableWorkersCount,
            long availableMachinesCount,
            long availableServicesCount
    ) {}

    public record CustomerBookingSummary(
            Long id,
            String bookingType,
            String jobAddress,
            String notes,
            BigDecimal totalAmount,
            String status,
            OffsetDateTime startAt,
            OffsetDateTime endAt,
            OffsetDateTime createdAt
    ) {}

    public record MarketplaceWorkerItem(
            Long workerId,
            String fullName,
            String address,
            String skills,
            BigDecimal expectedDailyWage,
            int experienceYears,
            BigDecimal serviceRadiusKm,
            String availabilityStatus,
            boolean nidVerified
    ) {}

    public record MarketplaceMachineItem(
            Long id,
            String name,
            String categoryName,
            String ownerName,
            BigDecimal hourlyRate,
            BigDecimal dailyRate,
            BigDecimal weeklyRate,
            boolean operatorIncluded,
            boolean deliveryAvailable,
            String status
    ) {}

    public record MarketplaceServiceItem(
            Long id,
            String title,
            String categoryName,
            String providerName,
            BigDecimal basePrice,
            String priceUnit,
            String availabilityStatus
    ) {}

    public record MarketplacePreview(
            List<MarketplaceWorkerItem> workers,
            List<MarketplaceMachineItem> machines,
            List<MarketplaceServiceItem> services
    ) {}
}
