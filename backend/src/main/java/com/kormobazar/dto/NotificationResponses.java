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
        WORKER_ACCEPTED, WORKER_BOOKED, PAYMENT_REVIEW, PAYMENT_CLOSED, PAYMENT_NEEDED, WORKER_DECLINED, WORKER_SILENT, NOBODY_FOUND, HOLD_EXPIRED, NEW_APPLICATION,
        WORKER_CANCELLED, WORKER_NO_SHOW, REPLACEMENT_SEARCH, WORK_STARTED,
        /** To both. */
        COMPLETION_SUBMITTED, COMPLETION_REJECTED, WORK_COMPLETED, PAYOUT_SENT, PAYOUT_WAITING,
        /** To the owner of a machine. */
        RENT_REQUESTED, RENT_STARTED, RENT_RETURN,
        /** To the renter. The first one asks for the deposit. */
        RENT_ACCEPTED, RENT_DECLINED, RENT_EXPIRED, RENT_HANDOVER, RENT_RETURN_REJECTED,
        /** To the renter, with the words of an admin. */
        RENT_RETURN_REMINDER,
        /** To the other side of a rental, or to both. */
        RENT_CONFIRMED, RENT_UNPAID, RENT_CANCELLED, RENT_HANDOVER_REJECTED, RENT_NO_SHOW, RENT_OVERDUE, RENT_COMPLETED,
        /** Damage: to the renter, then with the reason of the admin to both. */
        RENT_DAMAGE_REPORTED, RENT_DAMAGE_DECIDED,
        /** From an admin, to anyone. The link is the user's own id. */
        ACCOUNT_WARNING, ACCOUNT_SUSPENDED, SUSPENSION_ENDED, REPORT_CLOSED, CONTENT_HIDDEN, CONTENT_SHOWN,
        /** To both sides of work. The first one only to the side that did not ask for help. */
        DISPUTE_OPENED, DISPUTE_DECIDED,
        /** To the one who appealed against a no-show. The link is the work, or a rental with a minus. */
        APPEAL_ACCEPTED, APPEAL_REJECTED,
        /** To an owner who may no longer rent out machines. The link is the user's own id. */
        OWNER_APPEAL_ACCEPTED, OWNER_APPEAL_REJECTED,
        /** From an admin to many users. The link is the announcement. */
        ANNOUNCEMENT
    }

    /**
     * @param subject a name, an area, a job title, a machine, an amount in taka or the reason of an admin, depending on the type
     * @param subjectEn the English text of an ANNOUNCEMENT, whose subject is the Bangla one. Null for the others.
     * @param linkId a job post for NEW_APPLICATION, a rental for the RENT types and the
     *     customer's booking otherwise, or a rental with a minus when the money of a rental moves
     */
    public record Notification(
            Long id, Type type, String subject, String subjectEn, Long linkId, boolean read, OffsetDateTime createdAt) {}

    /** Newest first. */
    public record NotificationList(List<Notification> items, int unread) {}

    /** Sent over the WebSocket. */
    public record NotificationEvent(String type, Notification notification) {}
}
