package com.kormobazar.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.Set;

/** Worker profile form: personal details plus the work they do. */
public record UpdateWorkerRequest(
        @NotNull @Valid UpdateProfileRequest personal,
        @NotEmpty(message = "Choose at least one kind of work") Set<@NotNull Long> skillIds,
        @NotNull @DecimalMin("1") @DecimalMax("99999") @Digits(integer = 5, fraction = 2) BigDecimal expectedDailyWage,
        @NotNull @Min(0) @Max(70) Integer experienceYears,
        @NotNull @Min(1) @Max(20) Integer serviceRadiusKm
) {}
