package com.kormobazar.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.config.SecurityConfig;
import com.kormobazar.exception.ApiException;
import com.kormobazar.service.PaymentService;
import com.kormobazar.service.PaymentService.Result;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@Import(SecurityConfig.class)
@WebMvcTest(PaymentController.class)
class PaymentControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PaymentService paymentService;

    @Test
    void gatewayCallbacksNeedNoSignInAndSendTheBrowserToTheBooking() throws Exception {
        when(paymentService.complete("KB1", "v1")).thenReturn(Result.SUCCESS);
        when(paymentService.returnUrl(any(), any()))
                .thenAnswer(call -> "http://app/requests/1?payment=" + call.getArgument(1));

        mockMvc.perform(callback("success").param("val_id", "v1"))
                .andExpect(status().isSeeOther())
                .andExpect(redirectedUrl("http://app/requests/1?payment=success"));
        mockMvc.perform(callback("ipn").param("val_id", "v1")).andExpect(status().isOk());
        mockMvc.perform(callback("cancel")).andExpect(redirectedUrl("http://app/requests/1?payment=failed"));
        verify(paymentService).fail("KB1");

        when(paymentService.complete("KB1", "v1")).thenThrow(new ApiException(HttpStatus.BAD_GATEWAY, "Down"));
        mockMvc.perform(callback("success").param("val_id", "v1"))
                .andExpect(redirectedUrl("http://app/requests/1?payment=pending"));
        mockMvc.perform(callback("ipn").param("val_id", "v1")).andExpect(status().isBadGateway());
    }

    @Test
    void payingNeedsASignedInUser() throws Exception {
        mockMvc.perform(post("/api/customer/work-requests/1/pay")).andExpect(status().isUnauthorized());
    }

    private static MockHttpServletRequestBuilder callback(String name) {
        return post("/api/payments/sslcommerz/" + name)
                .header("Origin", "https://sandbox.sslcommerz.com")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .param("tran_id", "KB1");
    }
}
