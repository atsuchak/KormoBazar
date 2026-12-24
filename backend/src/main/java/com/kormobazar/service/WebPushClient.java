package com.kormobazar.service;

import com.kormobazar.config.PushProperties;
import com.kormobazar.repository.PushRepository.Subscription;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import com.nimbusds.jose.util.Base64URL;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Date;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

/** Talks to the push services of browsers: encryption from RFC 8291 and sender identity (VAPID) from RFC 8292. */
@Component
public class WebPushClient {

    private static final int POINT_BYTES = 65;
    private static final int RECORD_SIZE = 4096;
    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final PushProperties push;
    // Never follows redirects, so a push service address cannot lead anywhere else.
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(TIMEOUT).followRedirects(HttpClient.Redirect.NEVER).build();

    public WebPushClient(PushProperties push) {
        this.push = push;
    }

    /** Returns the HTTP status. 404 and 410 mean that the browser no longer wants messages. */
    public int send(Subscription browser, byte[] message, Duration keepFor)
            throws IOException, InterruptedException, GeneralSecurityException, JOSEException {
        URI address = URI.create(browser.endpoint());
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        byte[] body = encrypt(message, new Base64URL(browser.p256dh()).decode(), new Base64URL(browser.auth()).decode(),
                new ECKeyGenerator(Curve.P_256).generate(), salt);
        HttpRequest request = HttpRequest.newBuilder(address)
                .timeout(TIMEOUT)
                .header("Authorization", "vapid t=" + token(address) + ", k=" + push.publicKey())
                .header("Content-Encoding", "aes128gcm")
                .header("Content-Type", "application/octet-stream")
                .header("TTL", String.valueOf(keepFor.toSeconds()))
                .header("Urgency", "high")
                .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                .build();
        return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    private String token(URI address) throws JOSEException {
        SignedJWT token = new SignedJWT(new JWSHeader(JWSAlgorithm.ES256), new JWTClaimsSet.Builder()
                .audience(address.getScheme() + "://" + address.getAuthority())
                .expirationTime(Date.from(Instant.now().plus(Duration.ofHours(12))))
                .subject(push.subject())
                .build());
        token.sign(new ECDSASigner(key(new Base64URL(push.publicKey()).decode())
                .d(new Base64URL(push.privateKey())).build()));
        return token.serialize();
    }

    /** One aes128gcm record that only the browser with the private key of {@code browserPoint} can read. */
    static byte[] encrypt(byte[] message, byte[] browserPoint, byte[] auth, ECKey sender, byte[] salt)
            throws GeneralSecurityException, JOSEException {
        byte[] senderPoint = concat(new byte[] {4}, fixed(sender.getX().decode()), fixed(sender.getY().decode()));
        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(sender.toECPrivateKey());
        agreement.doPhase(key(browserPoint).build().toECPublicKey(), true);

        byte[] input = derive(auth, agreement.generateSecret(),
                concat(ascii("WebPush: info\0"), browserPoint, senderPoint), 32);
        byte[] contentKey = derive(salt, input, ascii("Content-Encoding: aes128gcm\0"), 16);
        byte[] nonce = derive(salt, input, ascii("Content-Encoding: nonce\0"), 12);

        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(contentKey, "AES"), new GCMParameterSpec(128, nonce));
        // The 2 marks the last record.
        byte[] encrypted = cipher.doFinal(concat(message, new byte[] {2}));
        byte[] header = ByteBuffer.allocate(5).putInt(RECORD_SIZE).put((byte) POINT_BYTES).array();
        return concat(salt, header, senderPoint, encrypted);
    }

    /** Fails with IllegalStateException when the point is not on the curve. */
    static ECKey.Builder key(byte[] point) {
        if (point.length != POINT_BYTES || point[0] != 4) {
            throw new IllegalStateException("Not an uncompressed P-256 point");
        }
        return new ECKey.Builder(Curve.P_256,
                Base64URL.encode(Arrays.copyOfRange(point, 1, 33)), Base64URL.encode(Arrays.copyOfRange(point, 33, 65)));
    }

    /** HKDF with SHA-256 for at most 32 bytes. */
    private static byte[] derive(byte[] salt, byte[] input, byte[] info, int length) throws GeneralSecurityException {
        return Arrays.copyOf(hmac(hmac(salt, input), concat(info, new byte[] {1})), length);
    }

    private static byte[] hmac(byte[] key, byte[] data) throws GeneralSecurityException {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(data);
    }

    /** Coordinates always take 32 bytes, also when they start with zeros. */
    private static byte[] fixed(byte[] coordinate) {
        return concat(new byte[32 - coordinate.length], coordinate);
    }

    private static byte[] ascii(String text) {
        return text.getBytes(StandardCharsets.US_ASCII);
    }

    private static byte[] concat(byte[]... parts) {
        ByteBuffer all = ByteBuffer.allocate(Arrays.stream(parts).mapToInt(part -> part.length).sum());
        for (byte[] part : parts) {
            all.put(part);
        }
        return all.array();
    }
}
