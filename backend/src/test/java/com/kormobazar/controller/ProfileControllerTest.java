package com.kormobazar.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.config.SecurityConfig;
import com.kormobazar.dto.CustomerDashboardResponse.ChecklistItem;
import com.kormobazar.dto.EmailVerifyResponse;
import com.kormobazar.dto.ProfileResponse;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import com.kormobazar.model.UserRole;
import com.kormobazar.service.AccountService;
import com.kormobazar.service.ProfileService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@Import(SecurityConfig.class)
@WebMvcTest(ProfileController.class)
class ProfileControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ProfileService profileService;
    @MockitoBean
    private AccountService accountService;

    @Test
    void onlyTheSignedInUserCanDeleteTheAccount() throws Exception {
        mockMvc.perform(delete("/api/profile")).andExpect(status().isUnauthorized());
        verifyNoInteractions(accountService);

        mockMvc.perform(delete("/api/profile").with(jwt().jwt(token -> token.subject("1")))).andExpect(status().isOk());
        verify(accountService).delete(1L);
    }

    @Test
    void getProfileReturnsProfileAndPostgisLocation() throws Exception {
        ProfileResponse response = new ProfileResponse(
                1L,
                "Rahim Mia",
                "rahim_mia",
                "rahim@example.com",
                "01711000000",
                null,
                "Mirpur 10, Dhaka",
                null,
                UserRole.CUSTOMER,
                true,
                true,
                false,
                false,
                false,
                80,
                List.of(new ChecklistItem("full_name", 15, true)),
                new GeoPoint(23.8069, 90.3687)
        );
        when(profileService.getProfile(1L)).thenReturn(response);

        mockMvc.perform(get("/api/profile").with(jwt().jwt(token -> token.subject("1"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailVerified").value(true))
                .andExpect(jsonPath("$.addressVerified").value(true))
                .andExpect(jsonPath("$.location.latitude").value(23.8069))
                .andExpect(jsonPath("$.location.longitude").value(90.3687));
    }

    @Test
    void verifyLocationValidatesCoordinates() throws Exception {
        String invalidBody = """
                {
                  "address": "Dhaka",
                  "latitude": 120.0,
                  "longitude": 90.4
                }
                """;

        mockMvc.perform(put("/api/profile/location").with(jwt().jwt(token -> token.subject("1")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidBody))
                .andExpect(status().isBadRequest());
    }

    @Test
    void verifyEmailEndpointReturnsSuccessMessage() throws Exception {
        when(profileService.verifyEmailToken(eq("abc123")))
                .thenReturn(new EmailVerifyResponse(1L, "rahim@example.com", "Email verified! Go back to your site."));

        mockMvc.perform(post("/api/profile/verify-email").param("token", "abc123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("rahim@example.com"))
                .andExpect(jsonPath("$.message").value("Email verified! Go back to your site."));
    }

    @Test
    void verifyLocationUpdatesAndReturnsProfile() throws Exception {
        ProfileResponse response = new ProfileResponse(
                1L,
                "Rahim Mia",
                "rahim_mia",
                "rahim@example.com",
                null,
                null,
                "Dhanmondi, Dhaka",
                null,
                UserRole.CUSTOMER,
                false,
                true,
                false,
                false,
                false,
                45,
                List.of(),
                new GeoPoint(23.7461, 90.3742)
        );
        when(profileService.verifyLocation(eq(1L), any())).thenReturn(response);

        String body = """
                {
                  "address": "Dhanmondi, Dhaka",
                  "latitude": 23.7461,
                  "longitude": 90.3742
                }
                """;

        mockMvc.perform(put("/api/profile/location").with(jwt().jwt(token -> token.subject("1")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.addressVerified").value(true))
                .andExpect(jsonPath("$.location.latitude").value(23.7461));
    }

    @Test
    void profileRejectsRequestsWithoutToken() throws Exception {
        mockMvc.perform(get("/api/profile").param("userId", "1"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(profileService);
    }
}
