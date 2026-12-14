package com.kormobazar.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.dto.CustomerDashboardResponse;
import com.kormobazar.dto.CustomerDashboardResponse.ChecklistItem;
import com.kormobazar.dto.CustomerDashboardResponse.DashboardStats;
import com.kormobazar.dto.CustomerDashboardResponse.MarketplacePreview;
import com.kormobazar.dto.CustomerDashboardResponse.ProfileSummary;
import com.kormobazar.model.UserRole;
import com.kormobazar.service.CustomerDashboardService;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(CustomerDashboardController.class)
class CustomerDashboardControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomerDashboardService dashboardService;

    @Test
    void getDashboardReturnsProfileStatsAndPreview() throws Exception {
        CustomerDashboardResponse payload = new CustomerDashboardResponse(
                new ProfileSummary(
                        1L,
                        "Rahim Mia",
                        "rahim_mia",
                        "rahim@example.com",
                        null,
                        null,
                        null,
                        UserRole.CUSTOMER,
                        false,
                        25,
                        List.of(new ChecklistItem("full_name", 15, true))
                ),
                new DashboardStats(1, 2, 3, new BigDecimal("500.00"), 1, 4, 2, 3),
                List.of(),
                new MarketplacePreview(List.of(), List.of(), List.of())
        );

        when(dashboardService.getDashboard(1L)).thenReturn(payload);

        mockMvc.perform(get("/api/customer/dashboard").param("userId", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profile.completionPercentage").value(25))
                .andExpect(jsonPath("$.profile.profileCompleted").value(false))
                .andExpect(jsonPath("$.stats.completedJobsCount").value(2));
    }
}
