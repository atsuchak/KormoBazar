package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.AdminDtos.Counts;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.PaymentDetails;
import com.kormobazar.dto.AdminDtos.PaymentRow;
import com.kormobazar.dto.AdminDtos.PaymentTotals;
import com.kormobazar.dto.AdminDtos.PayoutRow;
import com.kormobazar.dto.AdminDtos.Reason;
import com.kormobazar.service.AdminPaymentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Payments in the admin panel. SecurityConfig checks the role in the database before any of this runs. */
@RestController
@RequestMapping("/api/admin")
public class AdminPaymentController {

    private static final int MAX_PAGE = 100_000;

    private final AdminPaymentService paymentService;

    public AdminPaymentController(AdminPaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @GetMapping("/payments")
    public Page<PaymentRow> getPayments(
            @RequestParam(defaultValue = "") @Size(max = 100) String q,
            @RequestParam(required = false) @Size(max = 30) String status,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(defaultValue = "date") String sort,
            @RequestParam(defaultValue = "false") boolean asc,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page
    ) {
        return paymentService.getPayments(q, status, from, to, sort, asc, page);
    }

    @GetMapping("/payouts")
    public Page<PayoutRow> getPayouts(
            @RequestParam(defaultValue = "") @Size(max = 100) String q,
            @RequestParam(required = false) @Size(max = 30) String status,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(defaultValue = "date") String sort,
            @RequestParam(defaultValue = "false") boolean asc,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page
    ) {
        return paymentService.getPayouts(q, status, from, to, sort, asc, page);
    }

    @GetMapping("/payments/totals")
    public PaymentTotals getTotals(
            @RequestParam(required = false) LocalDate from, @RequestParam(required = false) LocalDate to) {
        return paymentService.getTotals(from, to);
    }

    @GetMapping("/payments/{id}")
    public PaymentDetails getPayment(@PathVariable Long id) {
        return paymentService.getPayment(id);
    }

    @PostMapping("/payments/{id}/refund")
    public PaymentDetails refund(@CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody Reason body) {
        return paymentService.refund(adminId, id, body.reason());
    }

    @PostMapping("/payments/{id}/close")
    public PaymentDetails close(@CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody Reason body) {
        return paymentService.close(adminId, id, body.reason());
    }

    @GetMapping("/counts")
    public Counts getCounts() {
        return paymentService.getCounts();
    }
}
