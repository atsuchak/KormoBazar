package com.kormobazar.dto;

import com.kormobazar.dto.AdminDtos.Person;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Payloads of the dashboard, the insights, the settings and the announcements of the admin panel. */
public final class InsightDtos {

    private InsightDtos() {}

    /** @param kind PAYMENTS, REPORTS, DISPUTES, APPEALS, DAMAGE, OWNER_APPEALS or NOT_BACK. @param oldest null when nothing is open */
    public record OpenCases(String kind, int count, OffsetDateTime oldest) {}

    /**
     * What happened in a period. Each number counts by the time of its own event, so work can be confirmed in one period
     * and completed in the next.
     *
     * @param kept taka of the payments that arrived in the period and stay with KormoBazar
     */
    public record Numbers(
            int newUsers, int workRequests, int confirmed, int completed, int cancelled, int rentals, BigDecimal kept) {}

    public record DayCount(LocalDate day, int requests, int completed) {}

    public record NameCount(String name, int count) {}

    /**
     * @param from first and @param to last day of the period in Bangladesh
     * @param before the same length of time right before it
     * @param days at least the last 7 days
     * @param categories work requests of the period, most first
     */
    public record Dashboard(
            LocalDate from, LocalDate to, List<OpenCases> open, Numbers now, Numbers before, int onlineWorkers,
            List<DayCount> days, List<NameCount> categories) {}

    /**
     * Demand in a square of about 2 km.
     *
     * @param area the name most customers gave it
     * @param workers who live there and do this work. @param online those of them who are online now
     */
    public record DemandArea(double latitude, double longitude, String area, int requests, int workers, int online) {}

    /**
     * Live requests of one area and category that ended without a worker.
     *
     * @param total all live requests there
     * @param hour of the day in Bangladesh when most of the failed ones were made
     */
    public record FailedSearches(
            String area, String category, int total, int failed, int nobodyNearby, int nobodyAccepted, int customerCancelled,
            int hour) {}

    public enum HintKind { SHARED_BKASH, CANCELLATIONS, MUTUAL_FIVE_STARS }

    /** @param key names this hint when it is marked as checked. @param latest null when there is no time for it */
    public record Hint(String key, HintKind kind, List<Person> users, int count, OffsetDateTime latest) {}

    public record Hints(List<Hint> items, int cancellationDays) {}

    public record CheckHint(@NotBlank @Size(max = 2000) String key, @NotBlank @Size(max = 500) String reason) {}

    public record SettingRow(String name, int value, int defaultValue, int min, int max) {}

    /** @param values only the changed ones */
    public record ChangeSettings(
            @NotEmpty Map<String, @NotNull Integer> values, @NotBlank @Size(max = 500) String reason) {}

    public enum Audience { ALL, CUSTOMER, WORKER }

    /** @param key made by the browser for each new announcement, so sending the form twice does not send the message twice */
    public record SendAnnouncement(
            @NotNull UUID key, @NotNull Audience audience, @NotBlank @Size(max = 500) String textBn,
            @NotBlank @Size(max = 500) String textEn, boolean push, @NotBlank @Size(max = 500) String reason) {}

    /** @param finishedAt null while it is still being sent */
    public record AnnouncementRow(
            Long id, String adminName, Audience audience, String textBn, String textEn, boolean push, int sent,
            OffsetDateTime createdAt, OffsetDateTime finishedAt) {}
}
