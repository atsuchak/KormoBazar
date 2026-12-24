package com.kormobazar.controller;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.config.SecurityConfig;
import com.kormobazar.dto.MarketplaceResponse;
import com.kormobazar.dto.MarketplaceResponse.EquipmentListing;
import com.kormobazar.dto.MarketplaceResponse.LaborListing;
import com.kormobazar.dto.WorkerResponses.Category;
import com.kormobazar.service.MarketplaceService;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@Import(SecurityConfig.class)
@WebMvcTest(MarketplaceController.class)
class MarketplaceControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private MarketplaceService marketplaceService;

    @Test
    void getMarketplaceReturnsLaborAndEquipmentListings() throws Exception {
        MarketplaceResponse payload = new MarketplaceResponse(
                List.of(new LaborListing(
                        1L,
                        "Md. Tariqul Islam",
                        List.of(new Category(4L, "Electrician", "ইলেকট্রিশিয়ান")),
                        "Mirpur 10, Dhaka",
                        new BigDecimal("950.00"),
                        5,
                        true,
                        null,
                        4.5,
                        2
                )),
                List.of(new EquipmentListing(
                        10L,
                        "Mahindra 575 DI Tractor",
                        "Tractor",
                        "45 HP tractor",
                        "Rafiq Agro Rentals",
                        "Savar, Dhaka",
                        new BigDecimal("1200.00"),
                        new BigDecimal("7500.00"),
                        new BigDecimal("42000.00"),
                        true,
                        true,
                        "AVAILABLE"
                ))
        );

        when(marketplaceService.getMarketplace("electrician")).thenReturn(payload);

        mockMvc.perform(get("/api/marketplace").param("q", "electrician"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.labors[0].skills[0].name").value("Electrician"))
                .andExpect(jsonPath("$.equipment[0].categoryName").value("Tractor"));
    }

    @Test
    void workerDetailsNeedASignedInUser() throws Exception {
        mockMvc.perform(get("/api/marketplace/workers/1")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/marketplace/workers/1").with(jwt())).andExpect(status().isOk());
    }
}
