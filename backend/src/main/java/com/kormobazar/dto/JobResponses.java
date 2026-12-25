package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Payloads for a customer's own job posts. */
public final class JobResponses {

    private JobResponses() {}

    /**
     * @param workersLeft places without a booked worker
     * @param pendingApplications applications waiting for the customer's answer
     * @param hiddenReason of the admin who hid it, null while workers can see it
     */
    public record Job(
            Long id,
            String status,
            String title,
            String description,
            Category category,
            BigDecimal wage,
            int workersNeeded,
            int workersLeft,
            String area,
            OffsetDateTime startAt,
            OffsetDateTime endAt,
            int pendingApplications,
            String hiddenReason
    ) {}

    /** @param bookingId the booking made by accepting, null before that */
    public record Applicant(
            Long applicationId,
            String status,
            Long workerId,
            String username,
            String fullName,
            String profileImageUrl,
            int experienceYears,
            Double distanceKm,
            Long bookingId
    ) {}

    public record JobDetails(Job job, List<Applicant> applicants) {}
}
