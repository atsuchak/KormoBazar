package com.kormobazar.dto;

import java.time.OffsetDateTime;
import java.util.List;

/** Payloads for the notification center. */
public final class NotificationResponses {

    private NotificationResponses() {}

    /** What happened. The app turns it into text and a link. */
    public enum Type {
        /** To the worker. */
        BOOKING_REQUESTED, PRICE_OFFERED, BOOKING_CONFIRMED, BOOKING_CANCELLED, BOOKING_EXPIRED,
        APPLICATION_ACCEPTED, APPLICATION_CONFIRMED, APPLICATION_REJECTED, JOB_TIME_CHANGED, MARKED_NO_SHOW,
        /** To the customer. */
        WORKER_ACCEPTED, WORKER_BOOKED, PAYMENT_REVIEW, PAYMENT_NEEDED, WORKER_DECLINED, WORKER_SILENT, NOBODY_FOUND, HOLD_EXPIRED, NEW_APPLICATION,
        WORKER_CANCELLED, WORKER_NO_SHOW, REPLACEMENT_SEARCH, WORK_STARTED,
        /** To both. */
        COMPLETION_SUBMITTED, COMPLETION_REJECTED, WORK_COMPLETED, PAYOUT_SENT, PAYOUT_WAITING,
        /** To the owner of a machine. */
        RENT_REQUESTED, RENT_STARTED, RENT_RETURN,
        /** To the renter. */
        RENT_ACCEPTED, RENT_DECLINED, RENT_EXPIRED, RENT_HANDOVER, RENT_RETURN_REJECTED,
        /** To the other side of a rental, or to both. */
        RENT_CANCELLED, RENT_HANDOVER_REJECTED, RENT_NO_SHOW, RENT_OVERDUE, RENT_COMPLETED
    }

    /**
     * @param subject a name, an area, a job title, a machine or an amount in taka, depending on the type
     * @param linkId a job post for NEW_APPLICATION, a rental for the RENT types and the customer's booking otherwise
     */
    public record Notification(
            Long id, Type type, String subject, Long linkId, boolean read, OffsetDateTime createdAt) {}

    /** Newest first. */
    public record NotificationList(List<Notification> items, int unread) {}

    /** Sent over the WebSocket. */
    public record NotificationEvent(String type, Notification notification) {}
}
