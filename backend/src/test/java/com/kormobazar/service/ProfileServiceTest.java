package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.kormobazar.dto.EmailVerifyResponse;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.dto.ProfileResponse;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import com.kormobazar.dto.UpdateAvatarRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.VerifyLocationRequest;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.ProfileRepository;
import com.kormobazar.repository.UserRepository;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class ProfileServiceTest {

    private UserRepository userRepository;
    private ProfileRepository profileRepository;
    private ResendEmailService resendEmailService;
    private ProfileService profileService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        profileRepository = mock(ProfileRepository.class);
        resendEmailService = mock(ResendEmailService.class);
        profileService = new ProfileService(userRepository, profileRepository, resendEmailService, mock(PayoutService.class));
    }

    @Test
    void verifyLocationUpdatesAddressAndPostgisPoint() {
        User user = activeUser(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(profileRepository.findUserLocation(1L))
                .thenReturn(Optional.of(new GeoPoint(23.8069, 90.3687)));

        ProfileResponse response = profileService.verifyLocation(
                1L,
                new VerifyLocationRequest("Mirpur 10, Dhaka", 23.8069, 90.3687)
        );

        assertTrue(response.addressVerified());
        assertEquals("Mirpur 10, Dhaka", response.address());
        assertNotNull(response.location());
        assertEquals(23.8069, response.location().latitude());
        assertEquals(90.3687, response.location().longitude());
        verify(profileRepository).updateUserLocationPoint(1L, 23.8069, 90.3687);
    }

    @Test
    void updateProfileRejectsDuplicatePhone() {
        User user = activeUser(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(userRepository.existsByPhoneAndIdNot("01711000000", 1L)).thenReturn(true);

        ApiException ex = assertThrows(
                ApiException.class,
                () -> profileService.updateProfile(1L, new UpdateProfileRequest("Rahim", "01711-000000", null, null))
        );

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
    }

    @Test
    void sendAndVerifyEmailLinkMarksUserVerified() {
        User user = activeUser(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        MessageResponse sent = profileService.sendVerificationEmail(1L);
        assertTrue(sent.message().contains("rahim@example.com"));
        verify(profileRepository).replaceEmailVerificationToken(eq(1L), any(String.class), any());
        verify(resendEmailService).sendEmailVerificationLink(eq("rahim@example.com"), eq("Rahim Mia"), any());

        when(profileRepository.findValidEmailTokenUserId("valid-token")).thenReturn(Optional.of(1L));
        EmailVerifyResponse verified = profileService.verifyEmailToken("valid-token");
        assertTrue(verified.message().contains("Go back to your site"));
        assertTrue(user.isEmailVerified());
        verify(profileRepository).markEmailTokenUsed("valid-token");
    }

    @Test
    void updateAvatarRejectsSvgAndAcceptsJpegDataUrl() {
        User user = activeUser(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(profileRepository.findUserLocation(1L)).thenReturn(Optional.empty());

        ApiException bad = assertThrows(
                ApiException.class,
                () -> profileService.updateAvatar(1L, new UpdateAvatarRequest("data:image/svg+xml;base64,PHN2Zz4="))
        );
        assertEquals(HttpStatus.BAD_REQUEST, bad.getStatus());

        ProfileResponse saved = profileService.updateAvatar(
                1L,
                new UpdateAvatarRequest("data:image/jpeg;base64,/9j/4AAQ")
        );
        assertEquals("data:image/jpeg;base64,/9j/4AAQ", saved.profileImageUrl());
    }

    private static User activeUser(Long id) {
        User user = new User();
        user.setId(id);
        user.setFullName("Rahim Mia");
        user.setUsername("rahim_mia");
        user.setEmail("rahim@example.com");
        user.setRole(UserRole.CUSTOMER);
        user.setActive(true);
        return user;
    }
}
