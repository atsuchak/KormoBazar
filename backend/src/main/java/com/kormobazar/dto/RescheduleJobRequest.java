package com.kormobazar.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;

/** A new start for a job post whose start has passed with free places. */
public record RescheduleJobRequest(@NotNull @Future OffsetDateTime startAt) {}
