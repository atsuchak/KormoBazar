package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.ChatResponses.Chat;
import com.kormobazar.dto.ChatResponses.Message;
import com.kormobazar.dto.ChatResponses.MessagePage;
import com.kormobazar.dto.SendMessageRequest;
import com.kormobazar.service.ChatService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Chats of the signed-in customer or worker. New messages are also pushed over /api/ws. */
@RestController
@RequestMapping("/api/chats")
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping
    public List<Chat> getChats(@CurrentUserId Long userId) {
        return chatService.getChats(userId);
    }

    @GetMapping("/{id}/messages")
    public MessagePage getMessages(
            @CurrentUserId Long userId, @PathVariable Long id, @RequestParam(required = false) Long before) {
        return chatService.getMessages(userId, id, before);
    }

    @PostMapping("/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public Message send(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody SendMessageRequest request) {
        return chatService.send(userId, id, request.body());
    }

    @PostMapping("/{id}/read")
    public List<Chat> markRead(@CurrentUserId Long userId, @PathVariable Long id) {
        return chatService.markRead(userId, id);
    }

    @DeleteMapping("/{id}")
    public List<Chat> delete(@CurrentUserId Long userId, @PathVariable Long id) {
        return chatService.delete(userId, id);
    }
}
