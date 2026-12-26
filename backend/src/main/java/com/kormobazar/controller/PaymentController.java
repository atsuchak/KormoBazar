package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.exception.ApiException;
import com.kormobazar.service.PaymentService;
import com.kormobazar.service.PaymentService.Result;
import java.net.URI;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Starts payments and takes the public SSLCommerz callbacks, which prove nothing by themselves. */
@RestController
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    public record PaymentPage(String url) {}

    @PostMapping("/api/customer/work-requests/{id}/pay")
    public PaymentPage pay(@CurrentUserId Long userId, @PathVariable Long id) {
        return new PaymentPage(paymentService.start(userId, id));
    }

    @PostMapping("/api/rentals/{id}/pay")
    public PaymentPage payDeposit(@CurrentUserId Long userId, @PathVariable Long id) {
        return new PaymentPage(paymentService.startDeposit(userId, id));
    }

    /** The customer's browser arrives here from the payment page and goes on to the booking. */
    @PostMapping("/api/payments/sslcommerz/success")
    public ResponseEntity<Void> success(
            @RequestParam("tran_id") String tranId, @RequestParam(value = "val_id", required = false) String valId) {
        String result;
        try {
            result = paymentService.complete(tranId, valId).name();
        } catch (ApiException ex) {
            // The gateway did not answer. The server callback can still settle it.
            result = "PENDING";
        }
        return redirect(tranId, result);
    }

    @PostMapping({"/api/payments/sslcommerz/fail", "/api/payments/sslcommerz/cancel"})
    public ResponseEntity<Void> fail(@RequestParam("tran_id") String tranId) {
        paymentService.fail(tranId);
        return redirect(tranId, Result.FAILED.name());
    }

    /** Server to server. An error status makes a problem visible in the SSLCommerz panel. */
    @PostMapping("/api/payments/sslcommerz/ipn")
    public ResponseEntity<Void> ipn(
            @RequestParam("tran_id") String tranId, @RequestParam(value = "val_id", required = false) String valId) {
        paymentService.complete(tranId, valId);
        return ResponseEntity.ok().build();
    }

    private ResponseEntity<Void> redirect(String tranId, String result) {
        return ResponseEntity.status(HttpStatus.SEE_OTHER)
                .location(URI.create(paymentService.returnUrl(tranId, result.toLowerCase(Locale.ROOT))))
                .build();
    }
}
