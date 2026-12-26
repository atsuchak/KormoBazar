package com.kormobazar.dto;

import com.fasterxml.jackson.annotation.JsonRawValue;
import com.kormobazar.model.UserRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Payloads of the admin panel. */
public final class AdminDtos {

    public static final int PAGE_SIZE = 25;

    private AdminDtos() {}

    /** Shown to the user for a warning or a suspension, and always kept in the audit log. */
    public record Reason(@NotBlank @Size(max = 500) String reason) {}

    public record CodeRequest(@NotBlank @Size(max = 150) String email) {}

    public record CodeLogin(
            @NotBlank @Size(max = 150) String email,
            @NotBlank @Pattern(regexp = "\\d{8}", message = "The code has 8 digits") String code) {}

    public record Page<T>(List<T> items, long total, int pageSize) {}

    /** DELETED is an account its owner has removed, only finished work keeps its row. */
    public enum UserStatus { ACTIVE, SUSPENDED, DELETED }

    /** @param rating average of the reviews of work, null without one */
    public record UserRow(
            Long id, String fullName, String username, String email, UserRole role, UserStatus status,
            BigDecimal rating, OffsetDateTime joinedAt) {}

    /**
     * Cancellations and no-shows count confirmed work and rentals that this user gave up or did not come to.
     *
     * @param bkashNumber masked
     */
    public record UserDetails(
            UserRow user, String phone, String bkashNumber, String address, boolean emailVerified,
            OffsetDateTime suspendedAt, String suspensionReason, int reviews, BigDecimal rentalRating, int rentalReviews,
            int completedWork, int completedRentals, int cancellations, int noShows) {}

    public enum RecordKind { WORK, JOBS, GIGS, MACHINES, RENTALS, PAYMENTS }

    /**
     * One line of what a user has done.
     *
     * @param role what this user was in it, or null when there is only one possibility
     * @param otherName the other side, if there is one
     * @param amount in taka
     */
    public record UserRecord(
            Long id, String title, String role, String otherName, String status, BigDecimal amount,
            OffsetDateTime createdAt) {}

    public enum BookingType { WORK, JOBS, RENTALS }

    public record Person(Long id, String name) {}

    public record CategoryName(Long id, String name, String domain) {}

    /**
     * One line of work, a job post or a rental.
     *
     * @param kind how the work was booked, null for the others
     * @param title of a job post, or the name of a machine
     * @param customer the renter of a rental
     * @param provider the worker or the owner of the machine, null while nobody has taken it
     * @param amount agreed price, or the wage of a job post
     */
    public record BookingRow(
            Long id, String kind, String title, String category, String area, Person customer, Person provider,
            String status, BigDecimal amount, OffsetDateTime startAt, OffsetDateTime endAt, OffsetDateTime createdAt) {}

    /** @param actor null when a timer did it. @param fromStatus null for the first entry of a rental */
    public record StatusChange(
            String fromStatus, String toStatus, Person actor, String cancelReason, String cancelNote,
            OffsetDateTime createdAt) {}

    /** A worker who was asked to take live work. */
    public record AskedWorker(
            Person worker, BigDecimal distanceKm, String status, OffsetDateTime sentAt, OffsetDateTime respondedAt) {}

    /**
     * @param bill null until one side says that the work is done
     * @param replacesId the cancelled work this one is the replacement of. @param replacedById the other direction
     */
    public record WorkDetails(
            BookingRow booking, String address, String note, OffsetDateTime workStartedAt, OffsetDateTime completedAt,
            Bill bill, Long jobPostId, Long replacesId, Long replacedById, List<StatusChange> timeline,
            List<AskedWorker> askedWorkers, List<PaymentRow> payments, List<PayoutRow> payouts) {}

    public record Applicant(Person worker, String status, OffsetDateTime createdAt) {}

    public record JobDetails(
            BookingRow booking, String address, String description, int workersNeeded, List<Applicant> applicants,
            List<BookingRow> bookings) {}

    /**
     * @param rental as the owner sees it
     * @param handoverPhotosAt when the server got the photos, null without any, like returnPhotosAt
     */
    public record RentalDetails(
            BookingRow booking, String address, MachineDtos.Rental rental, List<StatusChange> timeline,
            List<PaymentRow> payments, List<PayoutRow> payouts, OffsetDateTime handoverPhotosAt,
            OffsetDateTime returnPhotosAt) {}

    /**
     * A machine that should be back by now.
     *
     * @param notBackReportedAt when the owner asked for help, null when that did not happen
     * @param next the next rental of this machine that is confirmed or waits for its deposit, null without one
     */
    public record OverdueRental(
            Long id, String machineName, Person renter, String renterPhone, Person owner, OffsetDateTime endAt,
            OffsetDateTime notBackReportedAt, NextRental next) {}

    public record NextRental(Long id, Person renter, String status, OffsetDateTime startAt) {}

    /**
     * @param requestId null for the deposit of a rental, then rentalId is set
     * @param amount what the app asked for
     * @param gatewayAmount what arrived, null when it is not known
     * @param date when the money arrived, or when the payment was started
     */
    public record PaymentRow(
            Long id, Long requestId, Long rentalId, Person payer, String status, BigDecimal amount, BigDecimal gatewayAmount,
            OffsetDateTime date) {}

    /** @param refund true when it goes back to the payer. @param bkashNumber masked */
    public record PayoutRow(
            Long id, Long paymentId, Long requestId, Long rentalId, Person user, boolean refund, String status, BigDecimal amount,
            String bkashNumber, OffsetDateTime createdAt, OffsetDateTime recordedAt) {}

    /** @param refundable true when the amount to send back is known */
    public record PaymentDetails(
            PaymentRow payment, String currency, String tranId, OffsetDateTime createdAt, String valId, String bankTranId,
            String method, String gatewayCurrency, Boolean gatewayRisky, boolean refundable, List<PayoutRow> payouts) {}

    /**
     * Where the money went that arrived in a period. Payments in review and closed ones are not part of it.
     *
     * @param held advances of work that is not finished yet
     */
    public record PaymentTotals(
            BigDecimal received, BigDecimal refunded, BigDecimal paidToWorkers, BigDecimal held, BigDecimal kept) {}

    /** Open items for the sidebar. */
    public record Counts(int paymentsToReview, int reports, int disputes, int appeals, int damageClaims, int ownerAppeals,
                         int notBack, int contactRequests) {}

    public enum AuditAction {
        WARN, SUSPEND, END_SUSPENSION, NOTE, ADMIN_ACCESS, REFUND_PAYMENT, CLOSE_PAYMENT,
        CLOSE_REPORT, READ_CHAT, HIDE_CONTENT, SHOW_CONTENT, DECIDE_DISPUTE, DECIDE_APPEAL, ADD_CATEGORY, EDIT_CATEGORY,
        CHANGE_SETTINGS, SEND_ANNOUNCEMENT, CHECK_HINT, EXPORT_DATA, DECIDE_DAMAGE, DECIDE_OWNER_APPEAL,
        REMIND_RENTER, CALL_VISITOR
    }

    /** @param targetName null when the target no longer exists */
    public record AuditEntry(
            Long id, String adminName, AuditAction action, String targetType, Long targetId, String targetName,
            String reason, @JsonRawValue String oldValues, @JsonRawValue String newValues, OffsetDateTime createdAt) {}
}
