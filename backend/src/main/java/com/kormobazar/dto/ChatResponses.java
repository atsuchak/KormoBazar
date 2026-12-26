package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import java.time.OffsetDateTime;
import java.util.List;

/** Payloads for messages between the two sides of confirmed work or of a machine rental. */
public final class ChatResponses {

    private ChatResponses() {}

    /** @param id the confirmed work request the chat belongs to, or a rental id with a minus
     *  @param machineName null for work
     *  @param startAt when the work or the rental starts
     *  @param lastMessage null until someone writes */
    public record Chat(Long id, Category category, String machineName, String otherName, OffsetDateTime startAt,
                       Message lastMessage, int unread) {}

    /** @param mine whether the receiver of this payload wrote the message */
    public record Message(Long id, boolean mine, String body, OffsetDateTime createdAt) {}

    /** Oldest first.
     *  @param workerUsername the public profile of the other side, null for customers and hidden workers
     *  @param open false once the work or the rental is over, then the messages can only be read */
    public record MessagePage(List<Message> items, boolean hasMore, String otherName, String workerUsername, boolean open) {}

    /** Sent over the WebSocket. */
    public record MessageEvent(String type, Long chatId, Message message) {}
}
