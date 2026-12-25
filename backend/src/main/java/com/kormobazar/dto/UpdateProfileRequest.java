package com.kormobazar.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Request payload for updating personal profile details. */
public record UpdateProfileRequest(
        @NotBlank(message = "Full name is required")
        @Size(max = 120, message = "Full name must be at most 120 characters")
        String fullName,

        @Size(max = 20, message = "Phone number must be at most 20 characters")
        @Pattern(
                regexp = "^$|^[+]?[0-9\\s-]{7,20}$",
                message = "Please enter a valid phone number"
        )
        String phone,

        @Pattern(regexp = "^$|^01[3-9][0-9]{8}$", message = "Please enter a valid bKash number")
        String bkashNumber,

        /** Null keeps the current one. */
        @Pattern(regexp = UpdateProfileRequest.USERNAME, message = "Please enter a valid username")
        String username
) {
    /** Goes into links. Has a letter, so it cannot be a phone number, and no "-", which deleted accounts use. */
    public static final String USERNAME = "^(?=.*[a-z])[a-z0-9][a-z0-9._]{2,29}$";
}
