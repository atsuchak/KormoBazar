package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.kormobazar.dto.AuthResponse;
import com.kormobazar.dto.LoginRequest;
import com.kormobazar.dto.SignupRequest;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.RefreshTokenRepository;
import com.kormobazar.repository.UserRepository;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;

class AuthServiceTest {

    private UserRepository userRepository;
    private PasswordHasher passwordHasher;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        passwordHasher = new PasswordHasher();
        authService = new AuthService(userRepository, passwordHasher, new LoginAttemptLimiter(),
                mock(RefreshTokenRepository.class), mock(ResendEmailService.class), "admin@example.com");
    }

    @Test
    void signupHashesPasswordAndSavesNormalizedUser() {
        when(userRepository.existsByEmailIgnoreCase("karim@example.com")).thenReturn(false);
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });

        SignupRequest request = new SignupRequest(
                "Karim Uddin", "Karim@Example.com", "pass1234", UserRole.WORKER
        );

        AuthResponse response = authService.signup(request);

        assertEquals(10L, response.id());
        assertEquals("karim", response.username());
        assertEquals("karim@example.com", response.email());
        assertEquals(UserRole.WORKER, response.role());
        assertFalse(response.profileCompleted());
    }

    @ParameterizedTest
    @CsvSource({
            "karim@example.com, karim[0-9]{4}[0-9]?", // taken
            "Rahim.Mia+work@example.com, rahim.mia_work",
            "_nur-a@example.com, nur_a",
            "01711000000@example.com, user_[0-9a-f]{12}",
            "ab@example.com, user_[0-9a-f]{12}"
    })
    void defaultUsernameComesFromTheEmail(String email, String expected) {
        when(userRepository.existsByUsernameIgnoreCase("karim")).thenReturn(true);
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        String username = authService.signup(new SignupRequest("Karim", email, "pass1234", UserRole.WORKER)).username();
        assertTrue(username.matches(expected), username);
    }

    @ParameterizedTest
    @EnumSource(value = UserRole.class, names = {"ADMIN", "MACHINE_OWNER", "SERVICE_PROVIDER"})
    void signupRejectsRolesThatAreNotSelfAssignable(UserRole role) {
        SignupRequest request = new SignupRequest("Karim Uddin", "karim@example.com", "pass1234", role);

        ApiException ex = assertThrows(ApiException.class, () -> authService.signup(request));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void signupRejectsDuplicateEmail() {
        when(userRepository.existsByEmailIgnoreCase("karim@example.com")).thenReturn(true);
        SignupRequest request = new SignupRequest("Karim Uddin", "karim@example.com", "pass1234", UserRole.CUSTOMER);

        ApiException ex = assertThrows(ApiException.class, () -> authService.signup(request));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    void signupReportsConflictWhenAnotherSignupTakesTheEmailFirst() {
        when(userRepository.saveAndFlush(any(User.class))).thenThrow(new DataIntegrityViolationException("duplicate"));
        SignupRequest request = new SignupRequest("Karim Uddin", "karim@example.com", "pass1234", UserRole.CUSTOMER);

        ApiException ex = assertThrows(ApiException.class, () -> authService.signup(request));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    void loginBlocksEvenTheRightPasswordAfterTooManyFailures() {
        User user = new User();
        user.setRole(UserRole.CUSTOMER);
        user.setPasswordHash(passwordHasher.hash("secret99"));
        when(userRepository.findByEmailIgnoreCase("karim@example.com")).thenReturn(Optional.of(user));
        LoginRequest wrong = new LoginRequest("karim@example.com", "wrong");
        LoginRequest right = new LoginRequest("KARIM@example.com", "secret99");

        for (int i = 1; i < LoginAttemptLimiter.MAX_ATTEMPTS; i++) {
            assertThrows(ApiException.class, () -> authService.login(wrong));
        }
        authService.login(right); // A successful login clears the counter.

        for (int i = 0; i < LoginAttemptLimiter.MAX_ATTEMPTS; i++) {
            ApiException ex = assertThrows(ApiException.class, () -> authService.login(wrong));
            assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        }
        ApiException blocked = assertThrows(ApiException.class, () -> authService.login(right));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, blocked.getStatus());
    }

    @Test
    void loginVerifiesHashedPassword() {
        User user = new User();
        user.setId(5L);
        user.setFullName("Karim Uddin");
        user.setUsername("karim01");
        user.setEmail("karim@example.com");
        user.setRole(UserRole.MACHINE_OWNER);
        user.setActive(true);
        String hashed = passwordHasher.hash("secret99");
        user.setPasswordHash(hashed);

        assertNotEquals("secret99", hashed);
        assertTrue(passwordHasher.matches("secret99", hashed));

        when(userRepository.findByEmailIgnoreCase("karim@example.com")).thenReturn(Optional.of(user));

        AuthResponse response = authService.login(new LoginRequest("KARIM@example.com", "secret99"));
        assertEquals(5L, response.id());
        assertEquals(UserRole.MACHINE_OWNER, response.role());

        ApiException badPass = assertThrows(
                ApiException.class,
                () -> authService.login(new LoginRequest("karim@example.com", "wrong"))
        );
        assertEquals(HttpStatus.UNAUTHORIZED, badPass.getStatus());
    }
}
