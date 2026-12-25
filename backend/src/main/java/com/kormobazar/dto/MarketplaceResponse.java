package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import java.math.BigDecimal;
import java.util.List;

/** Public customer-facing marketplace payload for labor listings. */
public record MarketplaceResponse(List<LaborListing> labors) {

    /** @param area part of town and city, null when the address does not tell. The full address stays private. */
    public record LaborListing(
            Long workerId,
            String username,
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
}
