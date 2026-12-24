package com.kormobazar.dto;

import java.math.BigDecimal;

/**
 * What a piece of work costs in the end, in taka.
 *
 * @param extraMinutes charged minutes, without the free ones
 * @param advanceCredit the part of a paid advance that counts towards the price
 * @param due what the customer still gives to the worker
 */
public record Bill(BigDecimal price, int extraMinutes, BigDecimal extraAmount, BigDecimal advanceCredit, BigDecimal due) {

    /** @param advancePaid null without an advance. All of it counts, up to the total. */
    public static Bill of(BigDecimal price, int extraMinutes, BigDecimal extraAmount, BigDecimal advancePaid) {
        BigDecimal total = price.add(extraAmount);
        BigDecimal credit = advancePaid == null ? BigDecimal.ZERO : advancePaid.min(total);
        return new Bill(price, extraMinutes, extraAmount, credit, total.subtract(credit));
    }
}
