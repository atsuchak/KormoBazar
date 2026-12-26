package com.kormobazar.service;

import com.kormobazar.config.ChatSocketHandler;
import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.InsightDtos.AnnouncementRow;
import com.kormobazar.dto.InsightDtos.Audience;
import com.kormobazar.dto.InsightDtos.SendAnnouncement;
import com.kormobazar.dto.NotificationResponses.NotificationEvent;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AnnouncementRepository;
import com.kormobazar.repository.AnnouncementRepository.Notice;
import com.kormobazar.repository.AnnouncementRepository.Open;
import com.kormobazar.repository.AuditRepository;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Messages of admins to all users or one role. They are only saved at first, {@link #sendNext} delivers them. */
@Service
public class AnnouncementService {

    private static final int BATCH = 500;
    private static final Duration PUSH_KEPT = Duration.ofDays(1);

    private final AnnouncementRepository announcementRepository;
    private final AuditRepository auditRepository;
    private final ChatSocketHandler socket;
    private final PushService pushService;
    private final TransactionTemplate transaction;
    private CompletableFuture<Void> pushing = CompletableFuture.completedFuture(null);

    public AnnouncementService(
            AnnouncementRepository announcementRepository,
            AuditRepository auditRepository,
            ChatSocketHandler socket,
            PushService pushService,
            TransactionTemplate transaction
    ) {
        this.announcementRepository = announcementRepository;
        this.auditRepository = auditRepository;
        this.socket = socket;
        this.pushService = pushService;
        this.transaction = transaction;
    }

    private record Batch(boolean push, List<Notice> notices) {}

    public Page<AnnouncementRow> getAnnouncements(int page) {
        return announcementRepository.find(AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public int countRecipients(Audience audience) {
        return announcementRepository.countRecipients(audience);
    }

    @Transactional
    public void create(Long adminId, SendAnnouncement message) {
        Long id = announcementRepository.create(adminId, message)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This announcement was already sent"));
        auditRepository.save(adminId, AuditAction.SEND_ANNOUNCEMENT, AuditRepository.ANNOUNCEMENT, id, message.reason().trim(),
                null, Map.of("audience", message.audience().name(), "push", message.push(),
                        "textBn", message.textBn().trim(), "textEn", message.textEn().trim()));
    }

    /**
     * One batch. After an error the next run goes on where the last saved batch ended, so nobody gets a message twice.
     * The push messages go out after the batch is saved: a crash in between loses some of them, but repeats none.
     */
    @Scheduled(fixedDelay = 5000)
    public void sendNext() {
        if (!pushing.isDone()) {
            return;
        }
        Batch batch = transaction.execute(status -> {
            Optional<Open> open = announcementRepository.lockNext();
            return open.map(next -> new Batch(next.push(), announcementRepository.saveBatch(next, BATCH))).orElse(null);
        });
        if (batch == null || batch.notices().isEmpty()) {
            return;
        }
        for (Notice notice : batch.notices()) {
            socket.push(notice.userId(), new NotificationEvent("notification", notice.notification()));
        }
        if (batch.push()) {
            pushing = pushService.sendAnnouncement(batch.notices(), PUSH_KEPT);
        }
    }
}
