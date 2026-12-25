package com.kormobazar.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Tunable limits for live work matching. */
@ConfigurationProperties("app.matching")
public record MatchingProperties(
        int responseWindowSeconds,
        int holdMinutes,
        int radiusStartKm,
        int radiusStepKm,
        int radiusMaxKm,
        int batchSize,
        double lowRating,
        int distanceWeight,
        int jobsWeight,
        int cancelWeight,
        int priceWeight,
        int searchMinutes,
        int presenceTimeoutSeconds,
        int autoOfflineMinutes,
        int bookingReplyHours,
        int completionReplyHours,
        int advanceAmount,
        int cancelCustomerShare,
        int cancelWorkerShare,
        int extraFreeMinutes,
        int extraHourlyFee,
        int startRadiusMeters,
        int replacementMinMinutes,
        int freeCancels,
        int cancelDelaySeconds,
        int hotZoneRadiusMeters,
        int hotZoneMinJobs
) {}
