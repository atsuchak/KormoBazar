package com.kormobazar.controller;

import com.kormobazar.dto.AccessTokenResponse;
import com.kormobazar.dto.AdminDtos.CodeLogin;
import com.kormobazar.dto.AdminDtos.CodeRequest;
import com.kormobazar.dto.AuthResponse;
import com.kormobazar.dto.ForgotPasswordRequest;
import com.kormobazar.dto.LoginRequest;
import com.kormobazar.dto.LoginResponse;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.dto.ResetPasswordRequest;
import com.kormobazar.dto.SignupRequest;
import com.kormobazar.service.AdminLoginService;
import com.kormobazar.service.AuthService;
import com.kormobazar.service.TokenService;
import jakarta.validation.Valid;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for signup, login, password reset, token refresh, and logout. */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String REFRESH_COOKIE = "refresh_token";

    private final AuthService authService;
    private final AdminLoginService adminLoginService;
    private final TokenService tokenService;
    private final boolean cookieSecure;

    public AuthController(
            AuthService authService,
            AdminLoginService adminLoginService,
            TokenService tokenService,
            @Value("${app.auth.cookie-secure}") boolean cookieSecure
    ) {
        this.authService = authService;
        this.adminLoginService = adminLoginService;
        this.tokenService = tokenService;
        this.cookieSecure = cookieSecure;
    }

    @PostMapping("/signup")
    public ResponseEntity<AuthResponse> signup(@Valid @RequestBody SignupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.signup(request));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return signIn(authService.login(request));
    }

    /** The answer is the same for addresses that do not belong to an admin. */
    @PostMapping("/admin/code")
    public MessageResponse sendAdminCode(@Valid @RequestBody CodeRequest request) {
        adminLoginService.sendCode(request.email());
        return new MessageResponse("If this is an admin address, a code is on its way.");
    }

    @PostMapping("/admin/login")
    public ResponseEntity<LoginResponse> adminLogin(@Valid @RequestBody CodeLogin request) {
        return signIn(adminLoginService.login(request.email(), request.code()));
    }

    private ResponseEntity<LoginResponse> signIn(AuthResponse user) {
        String refreshToken = tokenService.createRefreshToken(user.id());
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookie(refreshToken, TokenService.REFRESH_TOKEN_TTL))
                .body(new LoginResponse(tokenService.createAccessToken(user.id()), user));
    }

    /** The answer is the same for unknown emails, so it does not reveal who has an account. */
    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.sendPasswordReset(request.email());
        return new MessageResponse("If this email has an account, a link is on its way.");
    }

    @PostMapping("/reset-password")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request.token(), request.password());
        return new MessageResponse("Your password has been changed.");
    }

    @PostMapping("/refresh")
    public ResponseEntity<AccessTokenResponse> refresh(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken
    ) {
        return ResponseEntity.ok(new AccessTokenResponse(tokenService.refreshAccessToken(refreshToken)));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken
    ) {
        tokenService.revokeRefreshToken(refreshToken);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, refreshCookie("", Duration.ZERO))
                .build();
    }

    private String refreshCookie(String value, Duration maxAge) {
        return ResponseCookie.from(REFRESH_COOKIE, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite("Strict")
                .path("/api/auth")
                .maxAge(maxAge)
                .build()
                .toString();
    }
}
