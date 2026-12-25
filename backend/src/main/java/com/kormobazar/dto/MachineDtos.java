package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Payloads of machine listings and rentals. */
public final class MachineDtos {

    private MachineDtos() {}

    public enum RentUnit { HOURLY, DAILY }

    public enum Condition { NEW, GOOD, USED }

    /**
     * @param operatorFee per day or hour like the rate, null when no operator comes with the machine
     * @param photos each one a new JPEG as a data URL or the id of a photo that stays, the first one is the cover
     */
    public record SaveMachine(
            @NotNull Long categoryId,
            @NotBlank @Size(max = 150) String name,
            @NotNull Condition condition,
            @NotNull RentUnit rentUnit,
            @NotNull @DecimalMin("1") @Digits(integer = 6, fraction = 2) BigDecimal rate,
            @DecimalMin("1") @Digits(integer = 6, fraction = 2) BigDecimal operatorFee,
            @Size(max = 1000) String description,
            @NotBlank @Size(max = 500) String address,
            @NotNull @DecimalMin("-90") @DecimalMax("90") Double latitude,
            @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitude,
            @NotNull @Size(min = 1, max = 5) List<@NotBlank @Size(max = 1_000_000) String> photos
    ) {}

    /** The exact place, only for the owner and for a renter whose rental is confirmed. */
    public record Place(String address, double latitude, double longitude) {}

    /**
     * @param area part of town and city, null when the address does not tell
     * @param distanceKm from the saved place of the viewer, null without one
     * @param rating average of its renters, 0 without one
     * @param mine true when the viewer owns the machine, only then with a place
     * @param hiddenReason of the admin who hid it, null while others can see it
     */
    public record Machine(
            Long id, Category category, String name, Condition condition, String description,
            RentUnit rentUnit, BigDecimal rate, BigDecimal operatorFee,
            String area, Double distanceKm, String ownerName, List<UUID> photos,
            double rating, int ratings, boolean mine, Place place, String hiddenReason) {}

    public record MachinePage(List<Machine> items, boolean hasMore, List<Category> categories) {}

    /** @param radiusKm how far the machines are shown now. @param blocked true after too many cancelled rentals */
    public record MyMachines(List<Machine> machines, List<Category> categories, int radiusKm, boolean blocked) {}

    /**
     * @param startAt only its day in Bangladesh counts for a machine that is rented by the day
     * @param units days or hours
     * @param price for everything together, less than the listed price is an offer
     */
    public record RentRequest(
            @NotNull OffsetDateTime startAt,
            @NotNull @Min(1) @Max(30) Integer units,
            boolean withOperator,
            @NotNull @DecimalMin("1") @Digits(integer = 9, fraction = 2) BigDecimal price,
            @Size(max = 500) String note
    ) {}

    /**
     * @param mine true for the owner of the machine
     * @param operatorFee null when the renter did not choose an operator
     * @param otherPhone null until the rental is confirmed
     * @param otherRating average of the other side as owner or renter of machines, 0 without one
     * @param place where to get the machine, null until the rental is confirmed
     * @param canHandOver true from the day of the rental on, unless the machine is still with someone else
     * @param canReportNoShow true when the time to hand it over has passed
     * @param lateUnits started days or hours after the end, still growing while the machine is out
     * @param lateFee for the owner. @param lateFine for KormoBazar
     * @param rated true when the viewer has rated the other side
     */
    public record Rental(
            Long id, Long machineId, String machineName, UUID photo, boolean mine, String otherName, String otherPhone,
            OffsetDateTime startAt, OffsetDateTime endAt, RentUnit rentUnit, int units, BigDecimal rate,
            BigDecimal operatorFee, BigDecimal listedPrice, BigDecimal price, String note, String status,
            OffsetDateTime answerBy, boolean cancellable, String area, Place place,
            double otherRating, int otherRatings, boolean canHandOver, boolean canReportNoShow,
            List<UUID> handoverPhotos, List<UUID> returnPhotos,
            int lateUnits, BigDecimal lateFee, BigDecimal lateFine, boolean rated) {}

    /** Front, back, side, and meter or marks, in this order. New JPEGs from the camera as data URLs. */
    public record CameraPhotos(
            @NotNull @Size(min = 4, max = 4) List<@NotBlank @Size(max = 1_000_000) String> photos) {}

    public record RateRental(@NotNull @Min(1) @Max(5) Integer rating) {}
}
