package com.kormobazar.dto;

import jakarta.validation.constraints.Size;

/** Request payload for updating or clearing a user's profile image. */
public record UpdateAvatarRequest(
        @Size(max = 750000, message = "Profile image is too large (max ~500KB)")
        String imageDataUrl
) {}
