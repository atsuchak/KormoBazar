package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.kormobazar.config.SecurityConfig;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.RefreshTokenRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.test.util.ReflectionTestUtils;

class TokenServiceTest {

    private final RefreshTokenRepository repository = mock(RefreshTokenRepository.class);
    private final SecurityConfig config = new SecurityConfig("unit-test-secret-with-at-least-32-chars");
    private final JwtDecoder decoder = ReflectionTestUtils.invokeMethod(config, "jwtDecoder");
    private final TokenService tokenService =
            new TokenService(ReflectionTestUtils.<JwtEncoder>invokeMethod(config, "jwtEncoder"), repository);

    @Test
    void accessTokenCarriesUserIdAndRejectsOtherKeys() {
        String token = tokenService.createAccessToken(7L);
        assertEquals("7", decoder.decode(token).getSubject());

        JwtDecoder otherDecoder = ReflectionTestUtils.invokeMethod(
                new SecurityConfig("another-secret-with-at-least-32-characters"), "jwtDecoder");
        assertThrows(JwtException.class, () -> otherDecoder.decode(token));
    }

    @Test
    void refreshTokenIsStoredHashedAndCanBeExchangedAndRevoked() {
        String refreshToken = tokenService.createRefreshToken(7L);
        ArgumentCaptor<String> hash = ArgumentCaptor.forClass(String.class);
        verify(repository).save(hash.capture(), eq(7L), any());
        assertNotEquals(refreshToken, hash.getValue());

        when(repository.findActiveUserId(hash.getValue())).thenReturn(Optional.of(7L));
        assertEquals("7", decoder.decode(tokenService.refreshAccessToken(refreshToken)).getSubject());

        tokenService.revokeRefreshToken(refreshToken);
        verify(repository).delete(hash.getValue());
    }

    @Test
    void missingOrUnknownRefreshTokenIsUnauthorized() {
        when(repository.findActiveUserId(anyString())).thenReturn(Optional.empty());
        for (String token : new String[] {null, "unknown"}) {
            ApiException ex = assertThrows(ApiException.class, () -> tokenService.refreshAccessToken(token));
            assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        }
    }

    @Test
    void shortSecretIsRejected() {
        assertThrows(IllegalStateException.class, () -> new SecurityConfig("short"));
    }
}
