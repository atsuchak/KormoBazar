package com.kormobazar.service;

import com.kormobazar.dto.Bill;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.WorkRequestRepository.Receipt;
import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.HtmlUtils;

/** Sends transactional emails via the Resend HTTP API. */
@Service
public class ResendEmailService {

    private static final String DEFAULT_FROM_EMAIL = "KormoBazar <onboarding@resend.dev>";
    private static final String DEFAULT_FRONTEND_URL = "http://localhost:3000";

    private static final Locale BANGLA = Locale.forLanguageTag("bn-BD");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("d MMMM yyyy, h:mm a").localizedBy(BANGLA);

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
        requireConfigured();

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

        send(recipientEmail, "Verify your email for KormoBazar", htmlBody, textBody);
    }

    /** In the background, so the answer time does not reveal whether the account exists. */
    @Async
    public void sendPasswordReset(String recipientEmail, String fullName, String token, long validMinutes) {
        sendPage(recipientEmail, "নতুন পাসওয়ার্ড দিন", fullName,
                "নিচের বোতামে চাপ দিয়ে নতুন পাসওয়ার্ড দিন। লিংকটি %s মিনিট কাজ করবে। আপনি না চেয়ে থাকলে এই ইমেইল বাদ দিন, পাসওয়ার্ড বদলাবে না।"
                        .formatted(number(validMinutes)),
                Map.of(), "নতুন পাসওয়ার্ড দিন",
                "/forgot-password?token=" + URLEncoder.encode(token, StandardCharsets.UTF_8));
    }

    /** English, like the admin panel. In the background for the same reason. */
    @Async
    public void sendAdminCode(String recipientEmail, String code, long validMinutes) {
        requireConfigured();
        String text = "Your code for the KormoBazar admin panel is %s. It works once, for %d minutes. "
                .formatted(code, validMinutes) + "If you did not ask for it, ignore this email.";
        send(recipientEmail, code + " is your KormoBazar admin code", "<p>" + text + "</p>", text);
    }

    /** After the advance of a booking for a later day is paid. */
    public void sendAdvanceBooked(Receipt receipt, boolean toCustomer) {
        Map<String, String> rows = new LinkedHashMap<>();
        rows.put("কাজ", receipt.category());
        rows.put(toCustomer ? "কর্মী" : "কাস্টমার", toCustomer ? receipt.workerName() : receipt.customerName());
        boolean several = receipt.days().size() > 1;
        if (several) {
            rows.put("কাজ শুরু", receipt.days().stream().map(ResendEmailService::time).collect(Collectors.joining(", ")));
        } else {
            rows.put("সময়", time(receipt.startAt()) + " থেকে " + time(receipt.endAt()));
        }
        rows.put("এলাকা", receipt.area());
        rows.put(several ? "প্রতিদিনের দাম" : "কাজের দাম", money(receipt.price()));
        rows.put("অগ্রিম দেওয়া হয়েছে", money(receipt.advancePaid()));
        sendPage(
                toCustomer ? receipt.customerEmail() : receipt.workerEmail(), "অগ্রিম বুকিং পাকা হয়েছে",
                toCustomer ? receipt.customerName() : receipt.workerName(), "বুকিংয়ের টাকা পাওয়া গেছে, কাজ পাকা।",
                rows, "বুকিং দেখুন", (toCustomer ? "/requests/" : "/worker/bookings/") + receipt.requestId());
    }

    /** To the customer once both sides agree that the work is done. */
    public void sendInvoice(Receipt receipt) {
        sendPage(
                receipt.customerEmail(), "ইনভয়েস KB-" + receipt.requestId(), receipt.customerName(),
                "আপনার কাজ শেষ হয়েছে। হিসাব নিচে দেওয়া হলো।",
                invoiceRows(receipt), "কাজটি দেখুন", "/requests/" + receipt.requestId());
    }

    static Map<String, String> invoiceRows(Receipt receipt) {
        Map<String, String> rows = new LinkedHashMap<>();
        rows.put("ইনভয়েস নম্বর", "KB-" + receipt.requestId());
        rows.put("কাজ", receipt.category());
        rows.put("কর্মী", receipt.workerName());
        rows.put("এলাকা", receipt.area());
        rows.put("কাজ শুরু", time(receipt.startedAt() != null ? receipt.startedAt() : receipt.startAt()));
        rows.put("কাজ শেষ", time(receipt.completedAt()));
        Bill bill = receipt.bill();
        rows.put("কাজের দাম", money(bill.price()));
        if (bill.extraMinutes() > 0) {
            rows.put("বাড়তি " + number(bill.extraMinutes()) + " মিনিট", money(bill.extraAmount()));
        }
        if (receipt.advancePaid() != null) {
            rows.put("অ্যাপে দেওয়া অগ্রিম", money(receipt.advancePaid()));
            rows.put("অগ্রিম থেকে দামে বাদ", money(bill.advanceCredit()));
        }
        rows.put("কর্মীকে দিতে হবে", money(bill.due()));
        return rows;
    }

    /** A new format each time, since it is not safe to share between threads. */
    private static String number(Number value) {
        return new DecimalFormat("#,##0.##", new DecimalFormatSymbols(BANGLA)).format(value);
    }

    private static String money(BigDecimal amount) {
        return "৳" + number(amount);
    }

    private static String time(OffsetDateTime time) {
        return TIME.format(time.atZoneSameInstant(ZoneId.of("Asia/Dhaka")));
    }

    private void sendPage(
            String recipientEmail, String subject, String fullName, String intro,
            Map<String, String> rows, String button, String path
    ) {
        requireConfigured();
        String url = frontendUrl + path;
        StringBuilder htmlRows = new StringBuilder();
        StringBuilder textRows = new StringBuilder();
        rows.forEach((label, value) -> {
            htmlRows.append("""
                    <tr><td style="padding: 8px 16px 8px 0; color: #4b5e52;">%s</td><td style="padding: 8px 0; font-weight: 600;">%s</td></tr>
                    """.formatted(label, HtmlUtils.htmlEscape(value)));
            textRows.append(label).append(": ").append(value).append('\n');
        });
        String htmlBody = """
                <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px 24px; color: #15261c;">
                  <p style="margin: 0 0 24px; font-size: 18px; font-weight: 700; color: #047857;">KormoBazar</p>
                  <h2 style="margin: 0 0 16px; font-size: 22px;">%s</h2>
                  <p style="margin: 0 0 8px; font-size: 16px;">%s,</p>
                  <p style="margin: 0 0 16px; font-size: 16px; line-height: 1.6;">%s</p>
                  <table style="margin: 0 0 24px; font-size: 16px; border-collapse: collapse;">%s</table>
                  <a href="%s" style="display: inline-block; background: #047857; color: #ffffff; text-decoration: none; font-size: 16px; padding: 12px 24px; border-radius: 12px;">%s</a>
                </div>
                """.formatted(subject, HtmlUtils.htmlEscape(fullName), intro, htmlRows, HtmlUtils.htmlEscape(url), button);
        send(recipientEmail, subject, htmlBody, "%s,\n\n%s\n\n%s\n%s\n".formatted(fullName, intro, textRows, url));
    }

    private void requireConfigured() {
        if (apiKey.isBlank()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Email service is not configured. Please add RESEND_API_KEY in backend/.env."
            );
        }
    }

    private void send(String recipientEmail, String subject, String htmlBody, String textBody) {
        Map<String, Object> payload = Map.of(
                "from", fromEmail,
                "to", List.of(recipientEmail),
                "subject", subject,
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
                    "Could not send email via Resend (" + ex.getStatusCode().value() + "). Check your Resend sender/API key."
            );
        } catch (RestClientException ex) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Failed to connect to email service. Please try again shortly."
            );
        }
    }
}
