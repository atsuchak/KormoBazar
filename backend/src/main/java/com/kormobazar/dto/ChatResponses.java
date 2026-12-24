package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import java.time.OffsetDateTime;
import java.util.List;

/** Payloads for messages between a customer and a worker. */
public final class ChatResponses {

    private ChatResponses() {}

    /** @param id the confirmed work request the chat belongs to
     *  @param lastMessage null until someone writes */
    public record Chat(Long id, Category category, String otherName, Message lastMessage, int unread) {}

    /** @param mine whether the receiver of this payload wrote the message */
    public record Message(Long id, boolean mine, String body, OffsetDateTime createdAt) {}

    /** Oldest first. */
    public record MessagePage(List<Message> items, boolean hasMore) {}

    /** Sent over the WebSocket. */
    public record MessageEvent(String type, Long chatId, Message message) {}
}
