package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.dto.PushDtos.PushKey;
import com.kormobazar.dto.PushDtos.Subscribe;
import com.kormobazar.dto.PushDtos.Unsubscribe;
import com.kormobazar.service.PushService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Turns web push on and off for the browser of the signed-in user. */
@RestController
@RequestMapping("/api/push")
public class PushController {

    private final PushService pushService;

    public PushController(PushService pushService) {
        this.pushService = pushService;
    }

    @GetMapping("/key")
    public PushKey getKey() {
        return pushService.getKey();
    }

    @PostMapping("/subscribe")
    public MessageResponse subscribe(@CurrentUserId Long userId, @Valid @RequestBody Subscribe browser) {
        pushService.subscribe(userId, browser);
        return new MessageResponse("Push is on");
    }

    @PostMapping("/unsubscribe")
    public MessageResponse unsubscribe(@CurrentUserId Long userId, @Valid @RequestBody Unsubscribe browser) {
        pushService.unsubscribe(userId, browser.endpoint());
        return new MessageResponse("Push is off");
    }
}
