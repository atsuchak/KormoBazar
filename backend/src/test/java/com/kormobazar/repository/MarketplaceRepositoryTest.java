package com.kormobazar.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

class MarketplaceRepositoryTest {

    @Test
    void publicAreaLeavesOutTheExactAddress() {
        assertEquals("Mirpur, Dhaka", MarketplaceRepository.area(
                "House 12, Road 5, Mirpur, Dhaka, Dhaka Division, 1216, Bangladesh"));
        assertEquals("মিরপুর, ঢাকা", MarketplaceRepository.area("বাসা ১২, মিরপুর, ঢাকা, ঢাকা বিভাগ, ১২১৬, বাংলাদেশ"));
        assertNull(MarketplaceRepository.area("23.8103, 90.4125"));
        assertNull(MarketplaceRepository.area("House 12"));
        assertNull(MarketplaceRepository.area(null));
    }
}
