package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Payloads for rating the other side after completed work. */
public final class ReviewDtos {

    private ReviewDtos() {}

    /**
     * Something to ask this user about a piece of work.
     *
     * @param completed true asks for a rating, false asks whether the work is done, since the other side says so
     * @param bill the final bill, or what it would be if this user agrees
     */
    public record PendingReview(
            Long requestId, Category category, String otherName, String otherImageUrl, boolean completed, Bill bill) {}

    public record CreateReview(
            @NotNull Long requestId,
            @NotNull @Min(1) @Max(5) Integer rating,
            @Size(max = 500) String comment
    ) {}
}
