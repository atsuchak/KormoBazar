package com.kormobazar.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * The same work of one worker on several days.
 *
 * @param work the first day, at the worker's own price for one day
 * @param otherStarts when the work starts on each other day. It takes as long as on the first.
 */
public record BookDaysRequest(
        @NotNull @Valid CreateWorkRequest work,
        @NotEmpty @Size(max = 9) List<@NotNull OffsetDateTime> otherStarts
) {}
