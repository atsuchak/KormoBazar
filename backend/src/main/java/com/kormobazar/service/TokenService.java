package com.kormobazar.service;

import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.RefreshTokenRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Issues short-lived JWT access tokens and revocable refresh tokens. */
@Service
public class TokenService {

    public static final Duration REFRESH_TOKEN_TTL = Duration.ofDays(30);
    private static final Duration ACCESS_TOKEN_TTL = Duration.ofMinutes(15);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final JwtEncoder jwtEncoder;
    private final RefreshTokenRepository refreshTokenRepository;

    public TokenService(JwtEncoder jwtEncoder, RefreshTokenRepository refreshTokenRepository) {
        this.jwtEncoder = jwtEncoder;
        this.refreshTokenRepository = refreshTokenRepository;
    }

    public String createAccessToken(Long userId) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(userId.toString())
                .issuedAt(now)
                .expiresAt(now.plus(ACCESS_TOKEN_TTL))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    @Transactional
    public String createRefreshToken(Long userId) {
        refreshTokenRepository.deleteExpired(userId);
        String token = generateSecureToken();
        refreshTokenRepository.save(hash(token), userId, Instant.now().plus(REFRESH_TOKEN_TTL));
        return token;
    }

    // shortcut: refresh tokens are not rotated, so parallel tabs and lost mobile responses do not log users out.
    // Add rotation with reuse detection if stolen-token detection becomes a requirement.
    public String refreshAccessToken(String refreshToken) {
        if (refreshToken == null) {
            throw sessionExpired();
        }
        return refreshTokenRepository.findActiveUserId(hash(refreshToken))
                .map(this::createAccessToken)
                .orElseThrow(TokenService::sessionExpired);
    }

    public void revokeRefreshToken(String refreshToken) {
        if (refreshToken != null) {
            refreshTokenRepository.delete(hash(refreshToken));
        }
    }

    static String generateSecureToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static ApiException sessionExpired() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Your session has expired. Please log in again.");
    }

    static String hash(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }
}
