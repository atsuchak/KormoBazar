package com.kormobazar.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.dto.AuthResponse;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.UserRole;
import com.kormobazar.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(AuthController.class)
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthService authService;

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
                  "username": "rahim_mia",
                  "email": "rahim@example.com",
                  "password": "secret123",
                  "confirmPassword": "secret123",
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
                  "username": "rahim_mia",
                  "email": "not-an-email",
                  "password": "secret123",
                  "confirmPassword": "secret123",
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
                .andExpect(jsonPath("$.email").value("rahim@example.com"))
                .andExpect(jsonPath("$.role").value("WORKER"));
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
}
