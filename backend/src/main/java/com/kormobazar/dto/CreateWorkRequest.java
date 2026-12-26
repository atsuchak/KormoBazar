package com.kormobazar.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.OffsetDateTime;

/**
 * A customer's request for work. Workers see only the area until the booking is confirmed.
 *
 * @param workerId the chosen worker, or null to ask online workers nearby
 * @param gigId the chosen service of that worker, or null for work at the daily wage
 */
public record CreateWorkRequest(
        Long workerId,
        Long gigId,
        @NotNull Long categoryId,
        @Size(max = 500) String note,
        @NotNull @DecimalMin("1") @Digits(integer = 8, fraction = 2) BigDecimal offerAmount,
        @NotBlank @Size(max = 120) String area,
        @NotBlank @Size(max = 500) String address,
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double latitude,
        @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitude,
        @NotNull OffsetDateTime startAt,
        @NotNull @Future OffsetDateTime endAt
) {
    @AssertTrue(message = "The work must end after it starts")
    public boolean isTimeRangeValid() {
        return startAt == null || endAt == null || endAt.isAfter(startAt);
    }

    /** The same work for as long, starting then. */
    public CreateWorkRequest startingAt(OffsetDateTime start) {
        return new CreateWorkRequest(workerId, gigId, categoryId, note, offerAmount, area, address, latitude, longitude,
                start, start.plus(Duration.between(startAt, endAt)));
    }
}
