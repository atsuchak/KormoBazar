package com.kormobazar.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

/** Visitors of the landing page who want a call. */
public final class ContactDtos {

    private ContactDtos() {}

    public record AskForCall(
            @NotNull @Pattern(regexp = "^01[3-9][0-9]{8}$", message = "Please enter a valid mobile number") String phone,
            @Size(max = 500) String question
    ) {}

    /** @param calledBy name of the admin, null while nobody has called */
    public record ContactRow(
            Long id, String phone, String question, OffsetDateTime createdAt,
            String calledBy, OffsetDateTime calledAt, String note) {}
}
