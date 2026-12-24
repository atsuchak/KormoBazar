package com.kormobazar.service;

import com.kormobazar.config.ChatSocketHandler;
import com.kormobazar.dto.NotificationResponses.Notification;
import com.kormobazar.dto.NotificationResponses.NotificationEvent;
import com.kormobazar.dto.NotificationResponses.NotificationList;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.NotificationRepository;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.repository.WorkRequestRepository.Receipt;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

/** Stores notifications with the change they report, then delivers them once that change is committed. */
@Service
public class NotificationService {

    private static final int LIST_LIMIT = 50;
    private static final Duration PUSH_KEPT = Duration.ofDays(1);
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final WorkRequestRepository workRequestRepository;
    private final ChatSocketHandler socket;
    private final ResendEmailService emailService;
    private final PushService pushService;
    private final ApplicationEventPublisher events;

    public NotificationService(
            NotificationRepository notificationRepository,
            WorkRequestRepository workRequestRepository,
            ChatSocketHandler socket,
            ResendEmailService emailService,
            PushService pushService,
            ApplicationEventPublisher events
    ) {
        this.notificationRepository = notificationRepository;
        this.workRequestRepository = workRequestRepository;
        this.socket = socket;
        this.emailService = emailService;
        this.pushService = pushService;
        this.events = events;
    }

    /** Call it inside the transaction of the change, so both are saved or neither. */
    public void notify(Long userId, Type type, String subject, Long linkId) {
        events.publishEvent(new Saved(userId, notificationRepository.save(userId, type, subject, linkId)));
    }

    public NotificationList getLatest(Long userId) {
        return new NotificationList(
                notificationRepository.findLatest(userId, LIST_LIMIT), notificationRepository.countUnread(userId));
    }

    public NotificationList markRead(Long userId, Long upToId) {
        notificationRepository.markRead(userId, upToId);
        return getLatest(userId);
    }

    @TransactionalEventListener
    public void push(Saved saved) {
        socket.push(saved.userId(), new NotificationEvent("notification", saved.notification()));
        Notification news = saved.notification();
        pushService.send(saved.userId(), news.type().name(), news.subject(), news.linkId(), PUSH_KEPT);
    }

    /**
     * Only a paid advance booking and the invoice go out by email, the rest reaches the phone as a push message.
     * The change stands even when the email cannot be sent.
     */
    @Async
    @TransactionalEventListener
    public void email(Saved saved) {
        Notification news = saved.notification();
        if (news.type() != Type.BOOKING_CONFIRMED && news.type() != Type.WORK_COMPLETED) {
            return;
        }
        Receipt receipt = workRequestRepository.findReceipt(news.linkId());
        if (news.type() == Type.WORK_COMPLETED) {
            // Both sides get this notification, but the invoice is for the customer.
            if (saved.userId().equals(receipt.customerId())) {
                send(news, () -> emailService.sendInvoice(receipt));
            }
        } else if (receipt.advancePaid() != null) {
            send(news, () -> emailService.sendAdvanceBooked(receipt, true));
            send(news, () -> emailService.sendAdvanceBooked(receipt, false));
        }
    }

    private static void send(Notification news, Runnable email) {
        try {
            email.run();
        } catch (ApiException ex) {
            log.warn("Email for notification {} was not sent: {}", news.id(), ex.getMessage());
        }
    }

    record Saved(Long userId, Notification notification) {}
}
