package com.kormobazar.service;

import com.kormobazar.config.ChatSocketHandler;
import com.kormobazar.dto.ChatResponses.Chat;
import com.kormobazar.dto.ChatResponses.Message;
import com.kormobazar.dto.ChatResponses.MessageEvent;
import com.kormobazar.dto.ChatResponses.MessagePage;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.ChatRepository;
import com.kormobazar.repository.ChatRepository.Participant;
import com.kormobazar.repository.UserRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Messages between the two sides of work or a machine rental. The chat opens once it is confirmed, and can only be read after the end. */
@Service
public class ChatService {

    private static final int PAGE_SIZE = 30;
    static final int MAX_PER_MINUTE = 30;

    private final UserRepository userRepository;
    private final ChatRepository chatRepository;
    private final ChatSocketHandler socket;

    public ChatService(UserRepository userRepository, ChatRepository chatRepository, ChatSocketHandler socket) {
        this.userRepository = userRepository;
        this.chatRepository = chatRepository;
        this.socket = socket;
    }

    public List<Chat> getChats(Long userId) {
        requireActive(userId);
        return chatRepository.findChats(userId);
    }

    public MessagePage getMessages(Long userId, Long chatId, Long beforeId) {
        Participant other = requireParticipant(chatId, userId);
        // One extra row tells whether there are older messages.
        List<Message> rows = chatRepository.findMessages(
                chatId, userId, beforeId != null ? beforeId : Long.MAX_VALUE, PAGE_SIZE + 1);
        return new MessagePage(rows.stream().limit(PAGE_SIZE).toList().reversed(), rows.size() > PAGE_SIZE,
                other.otherName(), other.workerUsername(), other.open());
    }

    /** Has no surrounding transaction on purpose: the message must be saved before anyone is told about it. */
    public Message send(Long userId, Long chatId, String body) {
        Participant other = requireParticipant(chatId, userId);
        if (!other.open()) {
            throw new ApiException(HttpStatus.CONFLICT, "This chat is closed");
        }
        if (chatRepository.countSentInLastMinute(userId) >= MAX_PER_MINUTE) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many messages. Wait a minute.");
        }
        Message sent = chatRepository.save(chatId, userId, body.trim());
        Message received = new Message(sent.id(), false, sent.body(), sent.createdAt());
        socket.push(userId, new MessageEvent("message", chatId, sent));
        socket.push(other.otherId(), new MessageEvent("message", chatId, received));
        return sent;
    }

    public List<Chat> markRead(Long userId, Long chatId) {
        requireParticipant(chatId, userId);
        chatRepository.markRead(chatId, userId);
        return chatRepository.findChats(userId);
    }

    /** Removes the chat from the own side only. */
    public List<Chat> delete(Long userId, Long chatId) {
        requireParticipant(chatId, userId);
        chatRepository.delete(chatId, userId);
        return chatRepository.findChats(userId);
    }

    private Participant requireParticipant(Long chatId, Long userId) {
        requireActive(userId);
        return chatRepository.findParticipant(chatId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Chat not found"));
    }

    private void requireActive(Long userId) {
        if (!userRepository.findById(userId)
                .map(user -> user.isActive() && user.getRole() != UserRole.ADMIN).orElse(false)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account cannot do that");
        }
    }
}
