package com.kormobazar.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.kormobazar.dto.MachineDtos.Deposit;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class DepositTest {

    @Test
    void sharesOutTheDepositAfterTheReturn() {
        // Rent with the late rent, fine, then: owner, renter, KormoBazar, cash.
        check(2000, 0, 500, 0, 0, 1500);
        check(3000, 100, 400, 0, 100, 2600); // The example of SRS 16.7.
        check(300, 0, 300, 200, 0, 0);
        check(200, 100, 200, 200, 100, 0);
        check(600, 100, 400, 0, 100, 200);
    }

    private static void check(int rent, int fine, int owner, int renter, int kormoBazar, int cash) {
        assertEquals(
                new Deposit(taka(500), true, taka(owner), taka(renter), taka(kormoBazar), taka(cash)),
                Deposit.afterReturn(taka(500), true, taka(rent), taka(fine)));
    }

    private static BigDecimal taka(int amount) {
        return BigDecimal.valueOf(amount);
    }
}
