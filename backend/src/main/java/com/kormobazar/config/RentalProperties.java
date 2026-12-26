package com.kormobazar.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** How far machines are shown, where cancelling too often ends that, the fine for a late return, and the deposit. */
@ConfigurationProperties("app.rental")
public record RentalProperties(
        int radiusKm, int minRadiusKm, int lateFine, int deposit, int payMinutes, int cancelRenterShare, int cancelOwnerShare) {}
