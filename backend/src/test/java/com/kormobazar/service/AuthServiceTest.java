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
import com.kormobazar.repository.UserRepository;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class AuthServiceTest {

    private UserRepository userRepository;
    private PasswordHasher passwordHasher;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        passwordHasher = new PasswordHasher();
        authService = new AuthService(userRepository, passwordHasher);
    }

    @Test
    void signupHashesPasswordAndSavesNormalizedUser() {
        when(userRepository.existsByEmailIgnoreCase("karim@example.com")).thenReturn(false);
        when(userRepository.existsByUsernameIgnoreCase("karim01")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });

        SignupRequest request = new SignupRequest(
                "Karim Uddin", "Karim01", "Karim@Example.com",
                "pass1234", "pass1234", UserRole.WORKER
        );

        AuthResponse response = authService.signup(request);

        assertEquals(10L, response.id());
        assertEquals("karim01", response.username());
        assertEquals("karim@example.com", response.email());
        assertEquals(UserRole.WORKER, response.role());
        assertFalse(response.profileCompleted());
    }

    @Test
    void signupRejectsAdminRole() {
        SignupRequest request = new SignupRequest(
                "Admin User", "adminuser", "admin@example.com",
                "pass1234", "pass1234", UserRole.ADMIN
        );

        ApiException ex = assertThrows(ApiException.class, () -> authService.signup(request));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void signupRejectsMismatchedPasswords() {
        SignupRequest request = new SignupRequest(
                "Karim Uddin", "karim01", "karim@example.com",
                "pass1234", "pass5678", UserRole.CUSTOMER
        );

        ApiException ex = assertThrows(ApiException.class, () -> authService.signup(request));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void signupRejectsDuplicateUsername() {
        when(userRepository.existsByEmailIgnoreCase("karim@example.com")).thenReturn(false);
        when(userRepository.existsByUsernameIgnoreCase("karim01")).thenReturn(true);

        SignupRequest request = new SignupRequest(
                "Karim Uddin", "karim01", "karim@example.com",
                "pass1234", "pass1234", UserRole.CUSTOMER
        );

        ApiException ex = assertThrows(ApiException.class, () -> authService.signup(request));
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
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
