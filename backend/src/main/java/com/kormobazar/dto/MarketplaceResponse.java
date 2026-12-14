package com.kormobazar.dto;

import java.math.BigDecimal;
import java.util.List;

/** Public customer-facing marketplace payload for labor and equipment listings. */
public record MarketplaceResponse(
        List<LaborListing> labors,
        List<EquipmentListing> equipment
) {

    public record LaborListing(
            Long workerId,
            String fullName,
            String occupation,
            List<String> skills,
            String bio,
            String address,
            BigDecimal expectedDailyWage,
            int experienceYears,
            BigDecimal serviceRadiusKm,
            String availabilityStatus,
            boolean nidVerified,
            String profileImageUrl
    ) {}

    public record EquipmentListing(
            Long id,
            String name,
            String categoryName,
            String description,
            String ownerName,
            String ownerAddress,
            BigDecimal hourlyRate,
            BigDecimal dailyRate,
            BigDecimal weeklyRate,
            boolean operatorIncluded,
            boolean deliveryAvailable,
            String status
    ) {}
}
