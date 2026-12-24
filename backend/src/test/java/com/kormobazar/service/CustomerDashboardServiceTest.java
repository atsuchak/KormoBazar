package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.CustomerDashboardRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkerRepository;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class CustomerDashboardServiceTest {

    private UserRepository userRepository;
    private CustomerDashboardService dashboardService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        dashboardService = new CustomerDashboardService(
                userRepository, mock(CustomerDashboardRepository.class), mock(WorkerRepository.class),
                null);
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

        assertEquals(25, user.getProfileCompletionPercentage());
        assertFalse(user.isProfileCompleted());
        assertEquals(6, CustomerDashboardService.buildChecklist(user).size());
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

        assertEquals(100, user.getProfileCompletionPercentage());
        assertTrue(user.isProfileCompleted());
    }

    @Test
    void throwsNotFoundForUnknownUser() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        ApiException ex = assertThrows(ApiException.class, () -> dashboardService.getDashboard(99L));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
    }
}
