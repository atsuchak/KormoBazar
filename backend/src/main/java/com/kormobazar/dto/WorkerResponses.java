package com.kormobazar.dto;

import com.kormobazar.dto.GigRequest.PriceUnit;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Payloads for the worker app. */
public final class WorkerResponses {

    private WorkerResponses() {}

    /** @param icon names the drawing in the app and stays the same when the category gets a new name */
    public record Category(Long id, String name, String nameBn, String icon) {}

    /**
     * @param ready the worker has a phone number and at least one kind of work
     * @param suspensionReason null unless an admin has suspended the account
     */
    public record Home(boolean online, boolean ready, String suspensionReason, IncomingRequest request, WorkItem current) {}

    public record IncomingRequest(
            Long id,
            Category category,
            String note,
            BigDecimal offerAmount,
            String area,
            double distanceKm,
            OffsetDateTime startAt,
            OffsetDateTime endAt,
            int secondsLeft,
            int windowSeconds
    ) {}

    /**
     * Address, customer name and phone stay null until the customer has confirmed.
     *
     * @param completionBy CUSTOMER or WORKER, who says that the work is done while the other side has not answered yet, otherwise null
     * @param cancellable the confirmed work can still be cancelled
     * @param startPlace where the worker can start the work now, null when it cannot start now
     * @param startedAt when the worker started, null before that
     * @param bill once one side says that the work is done, null before that
     * @param help see {@link WorkRequestResponse.Details}
     */
    public record WorkItem(
            Long id,
            String status,
            Category category,
            String note,
            BigDecimal offerAmount,
            String area,
            String address,
            String customerName,
            String customerPhone,
            OffsetDateTime startAt,
            OffsetDateTime endAt,
            Integer holdSecondsLeft,
            String completionBy,
            boolean cancellable,
            StartPlace startPlace,
            OffsetDateTime startedAt,
            Bill bill,
            String help
    ) {}

    /** The start is only accepted within this distance. */
    public record StartPlace(double latitude, double longitude, int radiusMeters) {}

    /** What the worker sees before deciding. @param exact false while the point is only the rough area */
    public record BookingDetails(
            WorkItem work,
            String customerName,
            String customerImageUrl,
            double averageRating,
            int totalReviews,
            double latitude,
            double longitude,
            boolean exact,
            Double distanceKm
    ) {}

    public record JobItem(
            Long id,
            String title,
            String description,
            Category category,
            BigDecimal wage,
            int workersNeeded,
            String area,
            Double distanceKm,
            OffsetDateTime startAt,
            OffsetDateTime endAt,
            boolean applied
    ) {}

    public record JobPage(List<JobItem> items, boolean hasMore) {}

    /** The point is rounded, so the map never shows the customer's exact address. */
    public record MapJob(JobItem job, double latitude, double longitude) {}

    /** An area with many open jobs close together. */
    public record HotZone(double latitude, double longitude, int radiusMeters, int jobCount) {}

    public record JobMap(GeoPoint center, List<MapJob> jobs, List<HotZone> hotZones) {}

    /** @param hiddenReason of the admin who hid it, null while customers can see it */
    public record Gig(
            Long id,
            Category category,
            String title,
            String description,
            BigDecimal price,
            PriceUnit priceUnit,
            boolean active,
            String hiddenReason
    ) {}

    /** Counts for the home screen. */
    public record Overview(int upcomingWork, int pendingApplications, int activeGigs) {}

    public record ApplicationItem(
            Long id,
            String status,
            String title,
            Category category,
            BigDecimal wage,
            String area,
            OffsetDateTime startAt,
            OffsetDateTime endAt
    ) {}

    public record WorkList(List<WorkItem> requests, List<ApplicationItem> applications) {}

    public record WorkDetails(BigDecimal expectedDailyWage, int experienceYears, int serviceRadiusKm) {}

    /** @param details null until the worker has saved the profile once */
    public record Account(ProfileResponse profile, List<Category> categories, List<Long> skillIds, WorkDetails details) {}
}
