package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.NotificationResponses.NotificationList;
import com.kormobazar.service.NotificationService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in user's own notifications. */
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public NotificationList getLatest(@CurrentUserId Long userId) {
        return notificationService.getLatest(userId);
    }

    @PostMapping("/read")
    public NotificationList markRead(@CurrentUserId Long userId, @RequestParam Long upTo) {
        return notificationService.markRead(userId, upTo);
    }
}
