package com.kormobazar.dto;

import com.kormobazar.dto.GigRequest.PriceUnit;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import com.kormobazar.dto.WorkerResponses.Category;
import java.math.BigDecimal;
import java.util.List;

/**
 * What every customer screen needs: who is signed in and the kinds of work to choose from.
 *
 * @param advanceAmount taka that confirms a booking for a later day
 * @param holdMinutes how long a slot is kept for the payment
 * @param suspensionReason null unless an admin has suspended the account
 */
public record CustomerDashboardResponse(
        ProfileSummary profile, List<Category> categories, int advanceAmount, int holdMinutes, String suspensionReason) {

    public record ChecklistItem(String key, int weight, boolean completed) {}

    /** @param location the saved home location, null until the customer sets it in the profile */
    public record ProfileSummary(
            String fullName,
            String phone,
            String profileImageUrl,
            String address,
            GeoPoint location
    ) {}

    /** @param distanceKm from a rounded worker location, null when one of the two locations is missing */
    public record GigCard(
            Long id,
            Long workerId,
            String username,
            String workerName,
            String workerImageUrl,
            boolean online,
            Category category,
            String title,
            String description,
            BigDecimal price,
            PriceUnit priceUnit,
            Double distanceKm,
            double averageRating,
            int totalReviews
    ) {}

    public record GigPage(List<GigCard> items, boolean hasMore) {}

    /** Someone who is online now. The point is rounded, so the map never shows where a worker exactly is. */
    public record MapWorker(
            Long workerId,
            String username,
            String fullName,
            String profileImageUrl,
            List<Category> skills,
            BigDecimal expectedDailyWage,
            int experienceYears,
            double distanceKm,
            double latitude,
            double longitude
    ) {}

    /** @param radiusKm how far around the center workers were looked for */
    public record WorkerMap(GeoPoint center, int radiusKm, List<MapWorker> workers) {}
}
