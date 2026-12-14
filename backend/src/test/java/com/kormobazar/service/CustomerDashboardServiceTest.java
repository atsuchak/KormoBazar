package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.kormobazar.dto.CustomerDashboardResponse;
import com.kormobazar.dto.CustomerDashboardResponse.DashboardStats;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.CustomerDashboardRepository;
import com.kormobazar.repository.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class CustomerDashboardServiceTest {

    private UserRepository userRepository;
    private CustomerDashboardRepository dashboardRepository;
    private CustomerDashboardService dashboardService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        dashboardRepository = mock(CustomerDashboardRepository.class);
        dashboardService = new CustomerDashboardService(userRepository, dashboardRepository);
    }

    @Test
    void returnsExactPartialProfileCompletionAfterSignup() {
        User user = new User();
        user.setId(1L);
        user.setFullName("Rahim Mia");
        user.setUsername("rahim_mia");
        user.setEmail("rahim@example.com");
        user.setRole(UserRole.CUSTOMER);
        user.setActive(true);

        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(dashboardRepository.fetchStats(1L)).thenReturn(
                new DashboardStats(0, 0, 0, BigDecimal.ZERO, 0, 2, 1, 3)
        );
        when(dashboardRepository.fetchRecentBookings(1L, 6)).thenReturn(List.of());
        when(dashboardRepository.fetchAvailableWorkers(6)).thenReturn(List.of());
        when(dashboardRepository.fetchAvailableMachines(6)).thenReturn(List.of());
        when(dashboardRepository.fetchAvailableServices(6)).thenReturn(List.of());

        CustomerDashboardResponse response = dashboardService.getDashboard(1L);

        assertEquals(25, response.profile().completionPercentage());
        assertFalse(response.profile().profileCompleted());
        assertEquals(6, response.profile().checklist().size());
        assertEquals(2, response.stats().availableWorkersCount());
    }

    @Test
    void returns100PercentWhenAllVerificationCriteriaAreMet() {
        User user = new User();
        user.setId(2L);
        user.setFullName("Karim Uddin");
        user.setUsername("karim01");
        user.setEmail("karim@example.com");
        user.setPhone("01711000000");
        user.setAddress("Mirpur 10, Dhaka");
        user.setEmailVerified(true);
        user.setAddressVerified(true);
        user.setNidVerified(true);
        user.setRole(UserRole.CUSTOMER);
        user.setActive(true);

        when(userRepository.findById(2L)).thenReturn(Optional.of(user));
        when(dashboardRepository.fetchStats(2L)).thenReturn(
                new DashboardStats(1, 3, 4, new BigDecimal("1500.00"), 2, 5, 2, 4)
        );
        when(dashboardRepository.fetchRecentBookings(2L, 6)).thenReturn(List.of());
        when(dashboardRepository.fetchAvailableWorkers(6)).thenReturn(List.of());
        when(dashboardRepository.fetchAvailableMachines(6)).thenReturn(List.of());
        when(dashboardRepository.fetchAvailableServices(6)).thenReturn(List.of());

        CustomerDashboardResponse response = dashboardService.getDashboard(2L);

        assertEquals(100, response.profile().completionPercentage());
        assertTrue(response.profile().profileCompleted());
        assertEquals(new BigDecimal("1500.00"), response.stats().escrowHeldAmount());
    }

    @Test
    void throwsNotFoundForUnknownUser() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        ApiException ex = assertThrows(ApiException.class, () -> dashboardService.getDashboard(99L));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
    }
}
