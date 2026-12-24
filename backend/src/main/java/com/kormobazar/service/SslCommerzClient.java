package com.kormobazar.service;

import com.kormobazar.config.PaymentProperties;
import com.kormobazar.exception.ApiException;
import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Talks to the SSLCommerz v4 API. */
@Component
public class SslCommerzClient {

    private static final Logger log = LoggerFactory.getLogger(SslCommerzClient.class);

    private final PaymentProperties payment;
    private final JsonMapper jsonMapper;
    private final RestClient restClient;

    public SslCommerzClient(PaymentProperties payment, JsonMapper jsonMapper) {
        this.payment = payment;
        this.jsonMapper = jsonMapper;
        SimpleClientHttpRequestFactory timeouts = new SimpleClientHttpRequestFactory();
        timeouts.setConnectTimeout(5_000);
        timeouts.setReadTimeout(20_000);
        this.restClient = RestClient.builder().baseUrl(payment.baseUrl()).requestFactory(timeouts).build();
    }

    /** What the gateway says about a finished payment. */
    public record Verified(
            String tranId, String valId, BigDecimal amount, String currency, String bankTranId, String method,
            boolean risky) {}

    /** Opens a payment and returns the address of the page where the customer pays. */
    public String openSession(String tranId, BigDecimal amount, String name, String email, String phone, String area) {
        String callback = payment.publicUrl() + "/api/payments/sslcommerz/";
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.setAll(Map.ofEntries(
                Map.entry("store_id", payment.storeId()),
                Map.entry("store_passwd", payment.storePassword()),
                Map.entry("total_amount", amount.toPlainString()),
                Map.entry("currency", "BDT"),
                Map.entry("tran_id", tranId),
                Map.entry("success_url", callback + "success"),
                Map.entry("fail_url", callback + "fail"),
                Map.entry("cancel_url", callback + "cancel"),
                Map.entry("ipn_url", callback + "ipn"),
                Map.entry("cus_name", name),
                Map.entry("cus_email", email),
                Map.entry("cus_phone", phone == null || phone.isBlank() ? "N/A" : phone),
                Map.entry("cus_add1", area),
                Map.entry("cus_city", area),
                Map.entry("cus_country", "Bangladesh"),
                Map.entry("shipping_method", "NO"),
                Map.entry("product_name", "Booking advance"),
                Map.entry("product_category", "Service"),
                Map.entry("product_profile", "general")));
        JsonNode answer = read(restClient.post()
                .uri("/gwprocess/v4/api.php")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form));
        String url = answer.path("GatewayPageURL").asString("");
        if (!"SUCCESS".equals(answer.path("status").asString("")) || !url.startsWith("https://")) {
            log.warn("SSLCommerz refused a session: {}", answer.path("failedreason").asString(""));
            throw unavailable();
        }
        return url;
    }

    /** Asks the gateway itself, since anybody can post to the callback address. Empty when it was not paid. */
    public Optional<Verified> verify(String valId) {
        JsonNode answer = read(restClient.get().uri(
                "/validator/api/validationserverAPI.php?val_id={val}&store_id={id}&store_passwd={pass}&v=1&format=json",
                valId, payment.storeId(), payment.storePassword()));
        String status = answer.path("status").asString("");
        if (!"VALID".equals(status) && !"VALIDATED".equals(status)) {
            return Optional.empty();
        }
        return Optional.of(new Verified(
                answer.path("tran_id").asString(""),
                valId,
                new BigDecimal(answer.path("amount").asString("0")),
                answer.path("currency_type").asString(""),
                answer.path("bank_tran_id").asString(null),
                answer.path("card_type").asString(null),
                "1".equals(answer.path("risk_level").asString("0"))
        ));
    }

    /** The gateway does not always label its JSON as JSON, so the text is read first. */
    private JsonNode read(RestClient.RequestHeadersSpec<?> request) {
        try {
            String body = request.retrieve().body(String.class);
            return jsonMapper.readTree(body == null ? "{}" : body);
        } catch (RestClientException | JacksonException ex) {
            // No message in the log, it could hold the address with the store password.
            log.warn("SSLCommerz did not answer: {}", ex.getClass().getSimpleName());
            throw unavailable();
        }
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "The payment service is not available. Try again shortly.");
    }
}
