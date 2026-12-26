package com.kormobazar.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** From how many cases on something is shown to admins as suspicious. */
@ConfigurationProperties("app.hints")
public record HintProperties(int sharedBkash, int cancellations, int cancellationDays, int mutualFiveStars) {}
