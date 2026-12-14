package com.kormobazar.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Public customer-facing detailed profile payload for a marketplace worker. */
public record WorkerProfileResponse(
        Long workerId,
        String fullName,
        String username,
        String occupation,
        List<SkillItem> skills,
        String bio,
        String address,
        Double latitude,
        Double longitude,
        BigDecimal expectedDailyWage,
        int experienceYears,
        BigDecimal serviceRadiusKm,
        String availabilityStatus,
        boolean nidVerified,
        boolean addressVerified,
        boolean phoneVerified,
        String profileImageUrl,
        OffsetDateTime memberSince,
        long completedJobsCount,
        double averageRating,
        int totalReviews,
        List<ReviewItem> reviews
) {

    public record SkillItem(
            String name,
            String description
    ) {}

    public record ReviewItem(
            Long id,
            String reviewerName,
            int rating,
            String comment,
            OffsetDateTime createdAt
    ) {}
}
