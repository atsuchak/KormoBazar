package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.util.Base64URL;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class WebPushTest {

    /** The worked example of RFC 8291, section 5. */
    @Test
    void encryptsLikeTheStandard() throws Exception {
        ECKey sender = WebPushClient.key(decode(
                        "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8"))
                .d(new Base64URL("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")).build();
        byte[] body = WebPushClient.encrypt(
                "When I grow up, I want to be a watermelon".getBytes(StandardCharsets.UTF_8),
                decode("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"),
                decode("BTBZMqHH6r4Tts7J_aSIgg"), sender, decode("DGv6ra1nlYgDCS1FRnbzlw"));
        assertEquals("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6Tlz"
                + "AC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
                Base64URL.encode(body).toString());
        assertThrows(IllegalStateException.class, () -> WebPushClient.key(new byte[65]));
    }

    @Test
    void sendsOnlyToKnownPushServices() {
        assertTrue(PushService.isPushService("https://fcm.googleapis.com/fcm/send/abc"));
        assertTrue(PushService.isPushService("https://web.push.apple.com/abc"));
        for (String other : new String[] {
                "http://fcm.googleapis.com/x", "https://localhost/x", "https://evilpush.apple.com/x",
                "https://fcm.googleapis.com.evil.com/x", "https://fcm.googleapis.com@evil.com/x",
                "https://fcm.googleapis.com:8080/x", "not a url"}) {
            assertFalse(PushService.isPushService(other), other);
        }
    }

    private static byte[] decode(String value) {
        return new Base64URL(value).decode();
    }
}
