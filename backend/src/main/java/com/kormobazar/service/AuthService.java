package com.kormobazar.service;

import com.kormobazar.dto.AuthResponse;
import com.kormobazar.dto.LoginRequest;
import com.kormobazar.dto.SignupRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.RefreshTokenRepository;
import com.kormobazar.repository.UserRepository;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Handles user registration, credential verification and password reset. */
@Service
public class AuthService {

    private static final Duration RESET_TTL = Duration.ofMinutes(30);

    private final UserRepository userRepository;
    private final PasswordHasher passwordHasher;
    private final LoginAttemptLimiter loginAttemptLimiter;
    private final RefreshTokenRepository refreshTokenRepository;
    private final ResendEmailService emailService;
    private final String adminEmail;

    public AuthService(
            UserRepository userRepository,
            PasswordHasher passwordHasher,
            LoginAttemptLimiter loginAttemptLimiter,
            RefreshTokenRepository refreshTokenRepository,
            ResendEmailService emailService,
            @Value("${app.admin.email}") String adminEmail
    ) {
        this.userRepository = userRepository;
        this.passwordHasher = passwordHasher;
        this.loginAttemptLimiter = loginAttemptLimiter;
        this.refreshTokenRepository = refreshTokenRepository;
        this.emailService = emailService;
        this.adminEmail = adminEmail.trim().toLowerCase(Locale.ROOT);
    }

    @Transactional
    public AuthResponse signup(SignupRequest request) {
        if (!request.role().isSelfAssignable()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Selected role is not allowed for signup");
        }

        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        // Otherwise a stranger could take the address before its admin has signed in once.
        if (normalizedEmail.equals(adminEmail) || userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw emailTaken();
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setUsername(defaultUsername(normalizedEmail));
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordHasher.hash(request.password()));
        user.setRole(request.role());
        user.setActive(true);

        User saved;
        try {
            saved = userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            // Two signups at once can both pass the checks above.
            if (String.valueOf(ex.getMostSpecificCause().getMessage()).contains("(username)")) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Please try again");
            }
            throw emailTaken();
        }
        return AuthResponse.from(saved, "Account created successfully. Complete your profile to unlock all features.");
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        loginAttemptLimiter.recordAttempt(normalizedEmail);
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        // Admins sign in with a code, see AdminLoginService.
        if (!passwordHasher.matches(request.password(), user.getPasswordHash()) || user.getRole() == UserRole.ADMIN) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        loginAttemptLimiter.reset(normalizedEmail);
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account is currently inactive");
        }

        return AuthResponse.from(user, "Logged in successfully");
    }

    /** Emails a link when the account exists. The caller must not learn whether it does. */
    @Transactional
    public void sendPasswordReset(String email) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        // Its own key, so asking for a link does not use up login attempts.
        loginAttemptLimiter.recordAttempt("reset:" + normalizedEmail);
        userRepository.findByEmailIgnoreCase(normalizedEmail).filter(User::isActive)
                .filter(user -> user.getRole() != UserRole.ADMIN).ifPresent(user -> {
            String token = TokenService.generateSecureToken();
            refreshTokenRepository.savePasswordReset(TokenService.hash(token), user.getId(), Instant.now().plus(RESET_TTL));
            emailService.sendPasswordReset(user.getEmail(), user.getFullName(), token, RESET_TTL.toMinutes());
        });
    }

    @Transactional
    public void resetPassword(String token, String password) {
        User user = refreshTokenRepository.takePasswordReset(TokenService.hash(token))
                .flatMap(userRepository::findById)
                .filter(User::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.GONE, "This link has expired or was already used"));
        user.setPasswordHash(passwordHasher.hash(password));
        userRepository.save(user);
        // Whoever knew the old password must not stay signed in.
        refreshTokenRepository.deleteAll(user.getId());
        loginAttemptLimiter.reset(user.getEmail());
    }

    /** The part before the "@", with a number behind it when someone has it already. */
    String defaultUsername(String email) {
        String name = email.substring(0, email.indexOf('@')).replaceAll("[^a-z0-9._]", "_").replaceFirst("^[._]+", "");
        name = name.substring(0, Math.min(name.length(), 25));
        if (name.matches(UpdateProfileRequest.USERNAME)) {
            if (!userRepository.existsByUsernameIgnoreCase(name)) {
                return name;
            }
            for (int attempt = 0; attempt < 5; attempt++) {
                String numbered = name + ThreadLocalRandom.current().nextInt(1000, 100_000);
                if (!userRepository.existsByUsernameIgnoreCase(numbered)) {
                    return numbered;
                }
            }
        }
        // Too short, or a phone number, which must not show in links.
        return "user_" + UUID.randomUUID().toString().substring(24);
    }

    private static ApiException emailTaken() {
        return new ApiException(HttpStatus.CONFLICT, "An account with this email already exists");
    }
}
