package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AuthResponse;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.AccountRepository;
import com.kormobazar.repository.AdminRepository;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.RefreshTokenRepository;
import com.kormobazar.repository.UserRepository;
import jakarta.persistence.EntityManager;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Admins sign in with a code from their mailbox and have no password. The address in ADMIN_EMAIL becomes an admin
 * with its first code, so nobody has to change the database by hand.
 */
@Service
public class AdminLoginService {

    private static final Duration CODE_TTL = Duration.ofMinutes(10);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final AdminRepository adminRepository;
    private final AccountRepository accountRepository;
    private final AuditRepository auditRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final SuspensionService suspensionService;
    private final AuthService authService;
    private final LoginAttemptLimiter limiter;
    private final ResendEmailService emailService;
    private final EntityManager entityManager;
    private final String adminEmail;

    public AdminLoginService(
            UserRepository userRepository,
            AdminRepository adminRepository,
            AccountRepository accountRepository,
            AuditRepository auditRepository,
            RefreshTokenRepository refreshTokenRepository,
            SuspensionService suspensionService,
            AuthService authService,
            LoginAttemptLimiter limiter,
            ResendEmailService emailService,
            EntityManager entityManager,
            @Value("${app.admin.email}") String adminEmail
    ) {
        this.userRepository = userRepository;
        this.adminRepository = adminRepository;
        this.accountRepository = accountRepository;
        this.auditRepository = auditRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.suspensionService = suspensionService;
        this.authService = authService;
        this.limiter = limiter;
        this.emailService = emailService;
        this.entityManager = entityManager;
        this.adminEmail = normalize(adminEmail);
    }

    /** The caller must not learn whether the address belongs to an admin. */
    @Transactional
    public void sendCode(String address) {
        String email = normalize(address);
        limiter.recordAttempt("admin:" + email);
        boolean admin = email.equals(adminEmail) || userRepository.findByEmailIgnoreCase(email)
                .filter(user -> user.isActive() && user.getRole() == UserRole.ADMIN).isPresent();
        if (admin) {
            // Longer than usual, since nothing else protects an admin account.
            String code = "%08d".formatted(RANDOM.nextInt(100_000_000));
            adminRepository.saveCode(email, hash(email, code), Instant.now().plus(CODE_TTL));
            emailService.sendAdminCode(email, code, CODE_TTL.toMinutes());
        }
    }

    /** A wrong code still counts as an attempt, so the transaction is kept then. */
    @Transactional(noRollbackFor = WrongCode.class)
    public AuthResponse login(String address, String code) {
        String email = normalize(address);
        String expected = adminRepository.tryCode(email).orElseThrow(WrongCode::new);
        if (!MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8), hash(email, code).getBytes(StandardCharsets.UTF_8))) {
            throw new WrongCode();
        }
        adminRepository.deleteCode(email);
        User user = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> create(email));
        if (user.getRole() != UserRole.ADMIN && email.equals(adminEmail)) {
            user = promote(user);
        }
        if (user.getRole() != UserRole.ADMIN || !user.isActive()) {
            throw new WrongCode();
        }
        limiter.reset("admin:" + email);
        return AuthResponse.from(user, "Logged in successfully");
    }

    private User create(String email) {
        User user = new User();
        user.setFullName("Admin");
        user.setUsername(authService.defaultUsername(email));
        user.setEmail(email);
        // Matches no password.
        user.setPasswordHash("");
        user.setRole(UserRole.ADMIN);
        user.setEmailVerified(true);
        User saved = userRepository.saveAndFlush(user);
        logAccess(saved.getId(), null);
        return saved;
    }

    /** The address already belongs to a customer or worker. Others may still count on them, so that has to end first. */
    private User promote(User user) {
        Long id = user.getId();
        accountRepository.lock(id);
        if (accountRepository.hasActiveWork(id)) {
            throw new ApiException(HttpStatus.CONFLICT, "This account still has confirmed work or rentals");
        }
        suspensionService.closeOpen(user);
        adminRepository.makeAdmin(id);
        // Sessions from before were opened with a password.
        refreshTokenRepository.deleteAll(id);
        logAccess(id, Map.of("role", user.getRole()));
        entityManager.refresh(user);
        return user;
    }

    private void logAccess(Long id, Map<String, ?> before) {
        auditRepository.save(id, AuditAction.ADMIN_ACCESS, AuditRepository.USER, id,
                "First sign-in with the admin address of the server", before, Map.of("role", UserRole.ADMIN));
    }

    private static String hash(String email, String code) {
        return TokenService.hash(email + ":" + code);
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static final class WrongCode extends ApiException {
        private WrongCode() {
            super(HttpStatus.UNAUTHORIZED, "This code is wrong or has expired");
        }
    }
}
