package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import java.math.BigDecimal;
import java.util.List;

/** Public customer-facing marketplace payload for labor and equipment listings. */
public record MarketplaceResponse(
        List<LaborListing> labors,
        List<EquipmentListing> equipment
) {

    /** @param area part of town and city, null when the address does not tell. The full address stays private. */
    public record LaborListing(
            Long workerId,
            String fullName,
            List<Category> skills,
            String area,
            BigDecimal expectedDailyWage,
            int experienceYears,
            boolean online,
            String profileImageUrl,
            double averageRating,
            int totalReviews
    ) {}

    public record EquipmentListing(
            Long id,
            String name,
            String categoryName,
            String description,
            String ownerName,
            String ownerArea,
            BigDecimal hourlyRate,
            BigDecimal dailyRate,
            BigDecimal weeklyRate,
            boolean operatorIncluded,
            boolean deliveryAvailable,
            String status
    ) {}
}
