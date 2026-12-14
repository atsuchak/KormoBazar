package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.kormobazar.dto.MarketplaceResponse;
import com.kormobazar.repository.MarketplaceRepository;
import java.util.List;
import org.junit.jupiter.api.Test;

class MarketplaceServiceTest {

    @Test
    void trimsSearchQueryBeforeQueryingRepository() {
        MarketplaceRepository repository = mock(MarketplaceRepository.class);
        MarketplaceService service = new MarketplaceService(repository);

        when(repository.fetchLaborListings("plumber", 50)).thenReturn(List.of());
        when(repository.fetchEquipmentListings("plumber", 50)).thenReturn(List.of());

        MarketplaceResponse response = service.getMarketplace("  plumber  ");

        verify(repository).fetchLaborListings("plumber", 50);
        verify(repository).fetchEquipmentListings("plumber", 50);
        assertEquals(0, response.labors().size());
        assertEquals(0, response.equipment().size());
    }
}
