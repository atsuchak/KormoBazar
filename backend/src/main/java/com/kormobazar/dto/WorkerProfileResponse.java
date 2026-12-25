package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import com.kormobazar.dto.WorkerResponses.Gig;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Worker details for signed-in customers. Address, location and phone stay private until a booking is confirmed. */
public record WorkerProfileResponse(
        Long workerId,
        String username,
        String fullName,
        String profileImageUrl,
        String area,
        String bio,
        List<Category> skills,
        List<Gig> gigs,
        BigDecimal expectedDailyWage,
        int experienceYears,
        BigDecimal serviceRadiusKm,
        boolean online,
        OffsetDateTime memberSince,
        long completedJobsCount,
        double averageRating,
        int totalReviews,
        List<ReviewItem> reviews
) {

    /** Time that is already taken. Says nothing about who booked it. */
    public record BusyTime(OffsetDateTime startAt, OffsetDateTime endAt) {}

    public record ReviewItem(
            Long id,
            String reviewerName,
            int rating,
            String comment,
            OffsetDateTime createdAt
    ) {}
}
