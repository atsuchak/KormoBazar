package com.kormobazar.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/** A customer's job post. The wage is for one worker. Workers see only the area until their booking is confirmed. */
public record CreateJobRequest(
        @NotNull Long categoryId,
        @NotBlank @Size(max = 150) String title,
        @Size(max = 500) String description,
        @NotNull @Min(1) @Max(50) Integer workersNeeded,
        @NotNull @DecimalMin("1") @Digits(integer = 8, fraction = 2) BigDecimal wage,
        @NotBlank @Size(max = 120) String area,
        @NotBlank @Size(max = 500) String address,
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double latitude,
        @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitude,
        @NotNull @Future OffsetDateTime startAt,
        @NotNull OffsetDateTime endAt
) {
    @AssertTrue(message = "The work must end after it starts")
    public boolean isTimeRangeValid() {
        return startAt == null || endAt == null || endAt.isAfter(startAt);
    }
}
