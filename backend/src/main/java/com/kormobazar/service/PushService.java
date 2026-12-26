package com.kormobazar.service;

import com.kormobazar.config.PushProperties;
import com.kormobazar.dto.PushDtos.PushKey;
import com.kormobazar.dto.PushDtos.PushMessage;
import com.kormobazar.dto.PushDtos.Subscribe;
import com.kormobazar.dto.NotificationResponses.Notification;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AnnouncementRepository.Notice;
import com.kormobazar.repository.PushRepository;
import com.kormobazar.repository.PushRepository.Subscription;
import com.nimbusds.jose.util.Base64URL;
import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/** Notifications that reach a phone while the app is closed. */
@Service
public class PushService {

    /** The push services of Chrome, Firefox, Safari and Edge. The server sends requests to no other address. */
    private static final List<String> PUSH_HOSTS = List.of(
            "fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com");
    private static final Logger log = LoggerFactory.getLogger(PushService.class);

    private final PushProperties push;
    private final PushRepository pushRepository;
    private final WebPushClient client;
    private final JsonMapper jsonMapper;

    public PushService(PushProperties push, PushRepository pushRepository, WebPushClient client, JsonMapper jsonMapper) {
        this.push = push;
        this.pushRepository = pushRepository;
        this.client = client;
        this.jsonMapper = jsonMapper;
    }

    public PushKey getKey() {
        return new PushKey(push.isConfigured() ? push.publicKey() : "");
    }

    @Transactional
    public void subscribe(Long userId, Subscribe browser) {
        if (!isPushService(browser.endpoint())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown push service");
        }
        try {
            WebPushClient.key(new Base64URL(browser.p256dh()).decode()).build();
        } catch (IllegalStateException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid push key");
        }
        pushRepository.save(userId, browser);
    }

    public void unsubscribe(Long userId, String endpoint) {
        pushRepository.delete(userId, endpoint);
    }

    /** Best effort in the background. The push service drops the message when the phone stays off longer than keepFor. */
    @Async
    public void send(Long userId, String type, String subject, Long linkId, Duration keepFor) {
        deliver(userId, type, subject, subject, linkId, keepFor);
    }

    /** One after the other on a single thread, so many of them do not hold up the news about work. */
    @Async
    public CompletableFuture<Void> sendAnnouncement(List<Notice> notices, Duration keepFor) {
        for (Notice notice : notices) {
            Notification news = notice.notification();
            deliver(notice.userId(), news.type().name(), news.subject(), news.subjectEn(), news.linkId(), keepFor);
        }
        return CompletableFuture.completedFuture(null);
    }

    private void deliver(Long userId, String type, String subject, String subjectEn, Long linkId, Duration keepFor) {
        if (!push.isConfigured()) {
            return;
        }
        for (Subscription browser : pushRepository.find(userId)) {
            try {
                byte[] message = jsonMapper.writeValueAsBytes(
                        new PushMessage(type, "en".equals(browser.lang()) ? subjectEn : subject, linkId, browser.worker(), browser.lang()));
                int status = client.send(browser, message, keepFor);
                if (status == 404 || status == 410) {
                    pushRepository.delete(userId, browser.endpoint());
                } else if (status >= 300) {
                    log.warn("Push service {} answered {}", URI.create(browser.endpoint()).getHost(), status);
                }
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                return;
            } catch (Exception ex) {
                // One broken browser must not keep the message from the others.
                log.warn("Push was not sent: {}", ex.getClass().getSimpleName());
            }
        }
    }

    static boolean isPushService(String endpoint) {
        try {
            URI address = URI.create(endpoint);
            return "https".equals(address.getScheme()) && address.getHost() != null
                    && address.getPort() == -1 && address.getUserInfo() == null
                    && PUSH_HOSTS.stream().anyMatch(
                            host -> address.getHost().equals(host) || address.getHost().endsWith("." + host));
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}
