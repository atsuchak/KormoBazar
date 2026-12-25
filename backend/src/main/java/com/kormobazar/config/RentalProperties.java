package com.kormobazar.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** How far machines are shown, where cancelling too often ends that, and the fine for a late return. */
@ConfigurationProperties("app.rental")
public record RentalProperties(int radiusKm, int minRadiusKm, int lateFine) {}
