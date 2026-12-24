package com.kormobazar.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * VAPID keys that identify this app to the push services of browsers. Push stays off until both are set.
 *
 * @param subject a mailto: or https: contact, which the push services require
 */
@ConfigurationProperties("app.push")
public record PushProperties(String publicKey, String privateKey, String subject) {

    public boolean isConfigured() {
        return !publicKey.isBlank() && !privateKey.isBlank();
    }
}
