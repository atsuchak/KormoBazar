package com.kormobazar.dto;

import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;

/** Response returned after a successful signup or login. */
public record AuthResponse(
        Long id,
        String fullName,
        String username,
        String email,
        UserRole role,
        boolean profileCompleted,
        int profileCompletionPercentage,
        String message
) {
    public static AuthResponse from(User user, String message) {
        return new AuthResponse(
                user.getId(),
                user.getFullName(),
                user.getUsername(),
                user.getEmail(),
                user.getRole(),
                user.isProfileCompleted(),
                user.getProfileCompletionPercentage(),
                message
        );
    }
}
