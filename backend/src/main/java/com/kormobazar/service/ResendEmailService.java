package com.kormobazar.service;

import com.kormobazar.exception.ApiException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.HtmlUtils;

/** Sends transactional verification links via the Resend HTTP API. */
@Service
public class ResendEmailService {

    private static final String DEFAULT_FROM_EMAIL = "KormoBazar <onboarding@resend.dev>";
    private static final String DEFAULT_FRONTEND_URL = "http://localhost:3000";

    private final RestClient restClient;
    private final String apiKey;
    private final String fromEmail;
    private final String frontendUrl;

    public ResendEmailService(
            @Value("${RESEND_API_KEY:}") String apiKey,
            @Value("${RESEND_FROM_EMAIL:}") String fromEmail,
            @Value("${APP_FRONTEND_URL:}") String frontendUrl
    ) {
        this.restClient = RestClient.builder()
                .baseUrl("https://api.resend.com")
                .build();
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.fromEmail = (fromEmail == null || fromEmail.isBlank()) ? DEFAULT_FROM_EMAIL : fromEmail.trim();
        this.frontendUrl = (frontendUrl == null || frontendUrl.isBlank())
                ? DEFAULT_FRONTEND_URL
                : frontendUrl.trim().replaceAll("/+$", "");
    }

    public void sendEmailVerificationLink(String recipientEmail, String fullName, String token) {
        if (apiKey.isBlank()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Email service is not configured. Please add RESEND_API_KEY in backend/.env."
            );
        }

        String verifyUrl = frontendUrl + "/verify-email?token="
                + URLEncoder.encode(token, StandardCharsets.UTF_8);

        String safeName = HtmlUtils.htmlEscape(fullName != null && !fullName.isBlank() ? fullName : "there");
        String safeUrl = HtmlUtils.htmlEscape(verifyUrl);

        String htmlBody = """
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; background: #ffffff; color: #0f172a; border: 1px solid #e2e8f0; border-radius: 16px;">
                  <div style="margin-bottom: 24px;">
                    <span style="display: inline-block; background: #16a34a; color: #ffffff; font-weight: 700; font-size: 16px; padding: 6px 12px; border-radius: 8px;">KormoBazar</span>
                  </div>
                  <h2 style="margin: 0 0 12px; font-size: 22px; color: #0f172a;">Verify your email address</h2>
                  <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6; color: #334155;">
                    Hi %s, welcome to KormoBazar! To verify your account and unlock job posting, bookings, and trusted marketplace access, please confirm your email by clicking the button below.
                  </p>
                  <div style="margin: 28px 0;">
                    <a href="%s" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; padding: 12px 24px; border-radius: 10px;">
                      Verify Email Address
                    </a>
                  </div>
                  <p style="margin: 0 0 10px; font-size: 13px; line-height: 1.5; color: #64748b;">
                    This verification link will expire in 24 hours. After clicking, you can go right back to your KormoBazar site.
                  </p>
                  <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #94a3b8; word-break: break-all;">
                    If the button does not work, copy and paste this link:<br/>
                    <a href="%s" style="color: #16a34a;">%s</a>
                  </p>
                </div>
                """.formatted(safeName, safeUrl, safeUrl, safeUrl);

        String textBody = "Hi " + (fullName != null ? fullName : "there")
                + ",\n\nWelcome to KormoBazar! Click the link below to verify your email address (valid for 24 hours):\n"
                + verifyUrl
                + "\n\nAfter verification, you can go back to your KormoBazar site.\n";

        Map<String, Object> payload = Map.of(
                "from", fromEmail,
                "to", List.of(recipientEmail),
                "subject", "Verify your email for KormoBazar",
                "html", htmlBody,
                "text", textBody
        );

        try {
            restClient.post()
                    .uri("/emails")
                    .header("Authorization", "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException ex) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Could not send verification email via Resend (" + ex.getStatusCode().value() + "). Check your Resend sender/API key."
            );
        } catch (RestClientException ex) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Failed to connect to email service. Please try again shortly."
            );
        }
    }
}
