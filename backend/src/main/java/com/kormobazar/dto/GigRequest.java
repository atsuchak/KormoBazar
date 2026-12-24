package com.kormobazar.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/** A service a worker offers. An inactive gig is paused and hidden from customers. */
public record GigRequest(
        @NotNull Long categoryId,
        @NotBlank @Size(max = 150) String title,
        @Size(max = 500) String description,
        @NotNull @DecimalMin("1") @DecimalMax("99999") @Digits(integer = 5, fraction = 2) BigDecimal price,
        @NotNull PriceUnit priceUnit,
        @NotNull Boolean active
) {
    public enum PriceUnit { HOURLY, DAILY, FIXED }
}
