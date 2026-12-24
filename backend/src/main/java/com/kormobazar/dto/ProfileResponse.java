package com.kormobazar.dto;

import com.kormobazar.dto.CustomerDashboardResponse.ChecklistItem;
import com.kormobazar.model.UserRole;
import java.util.List;

/** Full user profile payload including verification flags and PostGIS coordinates. */
public record ProfileResponse(
        Long id,
        String fullName,
        String username,
        String email,
        String phone,
        String bkashNumber,
        String address,
        String profileImageUrl,
        UserRole role,
        boolean emailVerified,
        boolean addressVerified,
        boolean nidVerified,
        boolean otpVerified,
        boolean profileCompleted,
        int completionPercentage,
        List<ChecklistItem> checklist,
        GeoPoint location
) {
    public record GeoPoint(double latitude, double longitude) {}
}
