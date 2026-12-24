package com.kormobazar.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Payloads for web push. */
public final class PushDtos {

    private PushDtos() {}

    /** @param publicKey empty while push is off */
    public record PushKey(String publicKey) {}

    /** What the browser gives for a subscription, and the language of the app there. */
    public record Subscribe(
            @NotBlank @Size(max = 1000) String endpoint,
            @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{87}") String p256dh,
            @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{22}") String auth,
            @NotNull @Pattern(regexp = "bn|en") String lang
    ) {}

    public record Unsubscribe(@NotBlank @Size(max = 1000) String endpoint) {}

    /** Sent to the browser, where the service worker turns it into text. */
    public record PushMessage(String type, String subject, Long linkId, boolean worker, String lang) {}
}
