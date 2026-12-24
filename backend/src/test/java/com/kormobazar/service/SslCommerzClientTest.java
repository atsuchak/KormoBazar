package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.kormobazar.config.PaymentProperties;
import com.kormobazar.exception.ApiException;
import com.kormobazar.service.SslCommerzClient.Verified;
import com.sun.net.httpserver.HttpServer;
import java.math.BigDecimal;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** A small local server stands in for the gateway, answers as text/html like the real one can. */
class SslCommerzClientTest {

    private HttpServer server;
    private SslCommerzClient client;
    private String answer;
    private String received;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", exchange -> {
            received = exchange.getRequestURI() + " "
                    + new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            byte[] body = answer.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "text/html");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        client = new SslCommerzClient(
                new PaymentProperties("shop", "p&ss", "http://127.0.0.1:" + server.getAddress().getPort(), "http://app"),
                new JsonMapper());
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    @Test
    void opensASession() {
        answer = "{\"status\":\"SUCCESS\",\"GatewayPageURL\":\"https://pay.example/1\"}";
        assertEquals("https://pay.example/1", open());
        assertTrue(received.startsWith("/gwprocess/v4/api.php "));
        assertTrue(received.contains("total_amount=500"));
        assertTrue(received.contains("store_passwd=p%26ss"));
        assertTrue(received.contains("success_url=http%3A%2F%2Fapp%2Fapi%2Fpayments%2Fsslcommerz%2Fsuccess"));
    }

    @Test
    void refusedOrBrokenSessionsFail() {
        for (String bad : new String[] {"{\"status\":\"FAILED\",\"failedreason\":\"Store\"}", "<html>", ""}) {
            answer = bad;
            assertThrows(ApiException.class, this::open);
        }
    }

    @Test
    void readsAValidatedPayment() {
        answer = "{\"status\":\"VALID\",\"tran_id\":\"KB1\",\"amount\":\"500.00\",\"currency_type\":\"BDT\","
                + "\"bank_tran_id\":\"B1\",\"card_type\":\"BKASH\",\"risk_level\":\"0\"}";
        assertEquals(new Verified("KB1", "v 1", new BigDecimal("500.00"), "BDT", "B1", "BKASH", false),
                client.verify("v 1").orElseThrow());
        assertTrue(received.contains("val_id=v%201&"));
        assertTrue(received.contains("store_passwd=p%26ss&"));
        answer = "{\"status\":\"INVALID_TRANSACTION\"}";
        assertTrue(client.verify("v").isEmpty());
    }

    private String open() {
        return client.openSession("KB1", new BigDecimal("500"), "Name", "a@example.com", null, "Mirpur");
    }
}
