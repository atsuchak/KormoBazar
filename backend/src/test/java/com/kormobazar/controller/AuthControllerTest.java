package com.kormobazar.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.config.SecurityConfig;
import com.kormobazar.dto.AuthResponse;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.UserRole;
import com.kormobazar.service.AdminLoginService;
import com.kormobazar.service.AuthService;
import com.kormobazar.service.TokenService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@Import(SecurityConfig.class)
@WebMvcTest(AuthController.class)
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AdminLoginService adminLoginService;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private TokenService tokenService;

    @Test
    void signupReturnsCreatedForValidRequest() throws Exception {
        AuthResponse response = new AuthResponse(
                1L, "Rahim Mia", "rahim_mia", "rahim@example.com",
                UserRole.CUSTOMER, false, 25, "Account created successfully."
        );
        when(authService.signup(any())).thenReturn(response);

        String body = """
                {
                  "fullName": "Rahim Mia",
                  "email": "rahim@example.com",
                  "password": "secret123",
                  "role": "CUSTOMER"
                }
                """;

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.username").value("rahim_mia"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.profileCompleted").value(false));
    }

    @Test
    void signupReturnsBadRequestForInvalidEmail() throws Exception {
        String body = """
                {
                  "fullName": "Rahim Mia",
                  "email": "not-an-email",
                  "password": "secret123",
                  "role": "CUSTOMER"
                }
                """;

        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists());
    }

    @Test
    void loginReturnsOkForValidCredentials() throws Exception {
        AuthResponse response = new AuthResponse(
                1L, "Rahim Mia", "rahim_mia", "rahim@example.com",
                UserRole.WORKER, false, 25, "Logged in successfully"
        );
        when(authService.login(any())).thenReturn(response);
        when(tokenService.createAccessToken(1L)).thenReturn("access");
        when(tokenService.createRefreshToken(1L)).thenReturn("refresh");

        String body = """
                {
                  "email": "rahim@example.com",
                  "password": "secret123"
                }
                """;

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("access"))
                .andExpect(jsonPath("$.user.role").value("WORKER"))
                .andExpect(cookie().value("refresh_token", "refresh"))
                .andExpect(cookie().httpOnly("refresh_token", true))
                .andExpect(cookie().secure("refresh_token", true))
                .andExpect(cookie().sameSite("refresh_token", "Strict"));
    }

    @Test
    void loginReturnsUnauthorizedWhenRejected() throws Exception {
        when(authService.login(any()))
                .thenThrow(new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        String body = """
                {
                  "email": "rahim@example.com",
                  "password": "wrong"
                }
                """;

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));
    }

    @Test
    void refreshReturnsNewAccessToken() throws Exception {
        when(tokenService.refreshAccessToken("refresh")).thenReturn("new-access");

        mockMvc.perform(post("/api/auth/refresh").cookie(new Cookie("refresh_token", "refresh")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("new-access"));
    }

    @Test
    void logoutRevokesTokenAndClearsCookie() throws Exception {
        mockMvc.perform(post("/api/auth/logout").cookie(new Cookie("refresh_token", "refresh")))
                .andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("refresh_token", 0));
        verify(tokenService).revokeRefreshToken("refresh");
    }
}
