package com.kormobazar.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * SSLCommerz store. Payments stay off until both values are set.
 *
 * @param baseUrl the sandbox or the live gateway
 * @param publicUrl where browsers and SSLCommerz reach this app
 */
@ConfigurationProperties("app.payment")
public record PaymentProperties(String storeId, String storePassword, String baseUrl, String publicUrl) {

    public boolean isConfigured() {
        return !storeId.isBlank() && !storePassword.isBlank();
    }
}
