package com.kormobazar.dto;

import com.fasterxml.jackson.annotation.JsonRawValue;
import com.kormobazar.dto.AdminDtos.Person;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Reports, disputes, appeals, hidden content and categories: what users send and what admins see and decide. */
public final class CaseDtos {

    private CaseDtos() {}

    // Reports

    public enum ReportTarget { USER, REVIEW, CHAT, GIG, JOB_POST, MACHINE }

    public enum ReportReason { FRAUD, ABUSE, FALSE_INFORMATION, UNSAFE, SPAM, OTHER }

    /** The answer of an admin to a report. */
    public enum ReportDecision {
        DISMISS("DISMISSED"), HIDE("HIDDEN"), WARN("WARNED"), SUSPEND("SUSPENDED");

        private final String status;

        ReportDecision(String status) {
            this.status = status;
        }

        public String status() {
            return status;
        }
    }

    /** @param targetId a chat has the id of its work, or of its rental with a minus */
    public record CreateReport(
            @NotNull ReportTarget target, @NotNull Long targetId, @NotNull ReportReason reason, @Size(max = 500) String note) {

        @AssertTrue(message = "Write what is wrong")
        public boolean isNoteGiven() {
            return reason != ReportReason.OTHER || (note != null && !note.isBlank());
        }
    }

    /**
     * @param reporter null when that account is gone, like reported
     * @param sameTarget open reports about the same thing, this one included
     */
    public record ReportRow(
            Long id, ReportTarget target, Long targetId, ReportReason reason, Person reported, Person reporter,
            String status, int sameTarget, OffsetDateTime createdAt) {}

    /**
     * @param snapshot the content as it was reported. Null for a chat, which is read in a step of its own.
     * @param targetHidden null when the target cannot be hidden or no longer exists
     * @param others earlier and later reports about the same user, newest first
     */
    public record ReportDetails(
            ReportRow report, String note, @JsonRawValue String snapshot, Boolean targetHidden, String decisionReason,
            String decidedBy, OffsetDateTime decidedAt, List<ReportRow> others) {}

    /** The messages up to the report, oldest first. */
    public record ReportedChat(@JsonRawValue String messages) {}

    /** @param reason read by the reported user, unless the report is dismissed. The reporter never sees it. */
    public record DecideReport(@NotNull ReportDecision decision, @NotBlank @Size(max = 500) String reason) {}

    // Disputes

    /** What one side of a dispute or an appeal has to say. */
    public record Statement(@NotBlank @Size(max = 1000) String text) {}

    public enum DisputeDecision {
        COMPLETE("COMPLETED"), COMPLETE_WITH_EXTRA("COMPLETED_WITH_EXTRA"),
        CUSTOMER_FAULT("CUSTOMER_FAULT"), WORKER_FAULT("WORKER_FAULT");

        private final String status;

        DisputeDecision(String status) {
            this.status = status;
        }

        public String status() {
            return status;
        }
    }

    /** @param reason both sides read it */
    public record DecideDispute(@NotNull DisputeDecision decision, @NotBlank @Size(max = 500) String reason) {}

    public record DisputeRow(
            Long id, Long requestId, String category, String area, Person customer, Person worker, boolean openedByWorker,
            String status, OffsetDateTime createdAt) {}

    /**
     * @param submittedByWorker who said that the work is done
     * @param extraMinutes of that end, charged only when the admin says so
     * @param advancePaid null without an advance
     */
    public record DisputeDetails(
            DisputeRow dispute, String customerStatement, String workerStatement, BigDecimal price,
            boolean submittedByWorker, OffsetDateTime submittedAt, int extraMinutes, BigDecimal extraAmount,
            BigDecimal advancePaid, String decisionReason, String decidedBy, OffsetDateTime decidedAt) {}

    // Appeals

    /** A booking or a rental, never both. */
    public record CreateAppeal(Long requestId, Long rentalId, @NotBlank @Size(max = 1000) String text) {

        @AssertTrue(message = "Choose one booking or rental")
        public boolean isOneCase() {
            return (requestId == null) != (rentalId == null);
        }
    }

    /**
     * What someone who did not come sees about it.
     *
     * @param title area of the work or name of the machine
     * @param status null without an appeal, otherwise OPEN, ACCEPTED or REJECTED
     * @param canAppeal false when the time for it is over or there is an appeal
     */
    public record MyAppeal(
            String title, OffsetDateTime startAt, String status, String decisionReason, boolean canAppeal) {}

    /** @param reportedBy the other side of the case */
    public record AppealRow(
            Long id, Long requestId, Long rentalId, String title, Person user, Person reportedBy, String statement,
            OffsetDateTime startAt, OffsetDateTime reportedAt, String status, String decisionReason, String decidedBy,
            OffsetDateTime decidedAt, OffsetDateTime createdAt) {}

    /** @param reason the user reads it */
    public record DecideAppeal(boolean accept, @NotBlank @Size(max = 500) String reason) {}

    // Damage of rented machines

    /** @param approved null unless an admin approved it, never more than claimed */
    public record DamageRow(
            Long id, Long rentalId, String machineName, Person owner, Person renter, BigDecimal claimed, BigDecimal approved,
            String status, OffsetDateTime createdAt) {}

    public record DamageDetails(
            DamageRow claim, String ownerStatement, String renterStatement, String decisionReason, String decidedBy,
            OffsetDateTime decidedAt) {}

    /** @param amount only when it is approved. @param reason both sides read it */
    public record DecideDamage(
            boolean approve, @DecimalMin("1") @Digits(integer = 9, fraction = 2) BigDecimal amount,
            @NotBlank @Size(max = 500) String reason) {

        @AssertTrue(message = "Enter an amount only for a claim that you approve")
        public boolean isAmountGiven() {
            return approve == (amount != null);
        }
    }

    // Owners who may no longer rent out machines

    public record OwnerAppealRow(Long id, Person user, String status, OffsetDateTime createdAt) {}

    /** @param causes the cancellations and no-shows behind the block, newest first */
    public record OwnerAppealDetails(
            OwnerAppealRow appeal, String statement, String decisionReason, String decidedBy, OffsetDateTime decidedAt,
            List<BlockCause> causes) {}

    /** One rental the owner gave up. The reason OWNER_NO_SHOW means that the renter reported it. */
    public record BlockCause(
            Long rentalId, String machineName, Person renter, OffsetDateTime startAt, String reason, String note,
            OffsetDateTime cancelledAt) {}

    // Content

    public enum ContentKind { GIG, JOB_POST, MACHINE, REVIEW }

    /** @param owner who wrote it. @param hiddenReason null while everyone can see it */
    public record ContentRow(
            Long id, String title, String text, Person owner, String hiddenReason, OffsetDateTime hiddenAt,
            OffsetDateTime createdAt) {}

    // Categories

    public enum CategoryDomain { LABOR, MACHINERY }

    /** @param uses gigs, job posts and workers, or machines */
    public record CategoryRow(Long id, String name, String nameBn, CategoryDomain domain, boolean active, int uses) {}

    public record AddCategory(
            @NotNull CategoryDomain domain, @NotBlank @Size(max = 100) String name, @NotBlank @Size(max = 100) String nameBn,
            @NotBlank @Size(max = 500) String reason) {}

    public record EditCategory(
            @NotBlank @Size(max = 100) String name, @NotBlank @Size(max = 100) String nameBn, @NotNull Boolean active,
            @NotBlank @Size(max = 500) String reason) {}
}
