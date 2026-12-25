package com.kormobazar.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.config.SecurityConfig;
import com.kormobazar.service.MachineService;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@Import(SecurityConfig.class)
@WebMvcTest(MachineController.class)
class MachineControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private MachineService machineService;

    @Test
    void guestsSeeTheListAndPhotosOnly() throws Exception {
        UUID photo = UUID.randomUUID();
        when(machineService.getPhoto(photo)).thenReturn(new byte[] {1, 2, 3});
        mockMvc.perform(get("/api/machines").param("q", "drill")).andExpect(status().isOk());
        verify(machineService).search(null, "drill", null, 0);
        mockMvc.perform(get("/api/machines/photos/" + photo))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_JPEG))
                .andExpect(header().string("Cache-Control", "max-age=31536000, public, immutable"));
        for (String path : new String[] {"/api/machines/mine", "/api/machines/1", "/api/machines/1/busy", "/api/rentals"}) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/rentals/1/accept")).andExpect(status().isUnauthorized());
    }

    @Test
    void theViewerComesFromTheToken() throws Exception {
        mockMvc.perform(get("/api/machines").with(jwt().jwt(token -> token.subject("7")))).andExpect(status().isOk());
        verify(machineService).search(7L, null, null, 0);
    }

    @Test
    void incompleteListingsAreRefused() throws Exception {
        mockMvc.perform(post("/api/machines").with(jwt().jwt(token -> token.subject("7")))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Drill\",\"photos\":[]}"))
                .andExpect(status().isBadRequest());
        verify(machineService, org.mockito.Mockito.never()).create(any(), any());
    }
}
