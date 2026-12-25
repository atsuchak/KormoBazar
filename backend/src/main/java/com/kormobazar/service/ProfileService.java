package com.kormobazar.service;

import com.kormobazar.dto.EmailVerifyResponse;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.dto.ProfileResponse;
import com.kormobazar.dto.ProfileResponse.GeoPoint;
import com.kormobazar.dto.UpdateAvatarRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.VerifyLocationRequest;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.repository.ProfileRepository;
import com.kormobazar.repository.UserRepository;
import java.time.OffsetDateTime;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Manages user profile updates, PostGIS location verification, and link-based email verification. */
@Service
public class ProfileService {

    private static final int TOKEN_TTL_HOURS = 24;

    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final ResendEmailService resendEmailService;
    private final PayoutService payouts;

    public ProfileService(
            UserRepository userRepository,
            ProfileRepository profileRepository,
            ResendEmailService resendEmailService,
            PayoutService payouts
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.resendEmailService = resendEmailService;
        this.payouts = payouts;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getProfile(Long userId) {
        User user = requireActiveUser(userId);
        return toProfileResponse(user);
    }

    @Transactional
    public ProfileResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = requireActiveUser(userId);
        user.setFullName(request.fullName().trim());

        String normalizedPhone = normalizePhone(request.phone());
        if (normalizedPhone != null && userRepository.existsByPhoneAndIdNot(normalizedPhone, userId)) {
            throw new ApiException(HttpStatus.CONFLICT, "This phone number is already linked to another account");
        }
        String username = request.username();
        if (username != null && !username.equalsIgnoreCase(user.getUsername())
                && userRepository.existsByUsernameIgnoreCase(username)) {
            throw usernameTaken();
        }
        if (username != null) {
            user.setUsername(username);
            try {
                userRepository.flush();
            } catch (DataIntegrityViolationException ex) {
                // Two people can pick the same one at the same moment.
                throw usernameTaken();
            }
        }
        user.setPhone(normalizedPhone);
        user.setBkashNumber(normalizePhone(request.bkashNumber()));
        if (user.getBkashNumber() != null) {
            payouts.sendWaiting(userId, user.getBkashNumber());
        }

        User saved = userRepository.save(user);
        return toProfileResponse(saved);
    }

    @Transactional
    public ProfileResponse updateAvatar(Long userId, UpdateAvatarRequest request) {
        User user = requireActiveUser(userId);
        String raw = request.imageDataUrl();
        if (raw == null || raw.isBlank()) {
            user.setProfileImageUrl(null);
        } else {
            String trimmed = raw.trim();
            if (!isAllowedImageSource(trimmed)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Only PNG, JPEG, or WebP profile images are allowed"
                );
            }
            user.setProfileImageUrl(trimmed);
        }
        User saved = userRepository.save(user);
        return toProfileResponse(saved);
    }

    @Transactional
    public ProfileResponse verifyLocation(Long userId, VerifyLocationRequest request) {
        User user = requireActiveUser(userId);
        user.setAddress(request.address().trim());
        user.setAddressVerified(true);
        User saved = userRepository.saveAndFlush(user);

        profileRepository.updateUserLocationPoint(userId, request.latitude(), request.longitude());
        return toProfileResponse(saved);
    }

    @Transactional
    public MessageResponse sendVerificationEmail(Long userId) {
        User user = requireActiveUser(userId);
        if (user.isEmailVerified()) {
            return new MessageResponse("Your email is already verified.");
        }

        String token = TokenService.generateSecureToken();
        OffsetDateTime expiresAt = OffsetDateTime.now().plusHours(TOKEN_TTL_HOURS);
        profileRepository.replaceEmailVerificationToken(userId, token, expiresAt);
        resendEmailService.sendEmailVerificationLink(user.getEmail(), user.getFullName(), token);

        return new MessageResponse("Verification link sent to " + user.getEmail() + ". Please check your inbox.");
    }

    @Transactional
    public EmailVerifyResponse verifyEmailToken(String token) {
        if (token == null || token.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Verification token is missing");
        }

        String trimmedToken = token.trim();
        Long userId = profileRepository.findValidEmailTokenUserId(trimmedToken)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Verification link is invalid or has expired. Please request a new link from your profile."
                ));

        User user = requireActiveUser(userId);
        user.setEmailVerified(true);
        userRepository.save(user);
        profileRepository.markEmailTokenUsed(trimmedToken);

        return new EmailVerifyResponse(
                user.getId(),
                user.getEmail(),
                "Email verified! Go back to your site."
        );
    }

    private User requireActiveUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account is currently inactive");
        }
        return user;
    }

    private ProfileResponse toProfileResponse(User user) {
        GeoPoint location = profileRepository.findUserLocation(user.getId()).orElse(null);
        return new ProfileResponse(
                user.getId(),
                user.getFullName(),
                user.getUsername(),
                user.getEmail(),
                user.getPhone(),
                user.getBkashNumber(),
                user.getAddress(),
                user.getProfileImageUrl(),
                user.getRole(),
                user.isEmailVerified(),
                user.isAddressVerified(),
                user.isNidVerified(),
                user.isOtpVerified(),
                user.isProfileCompleted(),
                user.getProfileCompletionPercentage(),
                CustomerDashboardService.buildChecklist(user),
                location
        );
    }

    private static boolean isAllowedImageSource(String value) {
        return value.startsWith("data:image/jpeg;base64,")
                || value.startsWith("data:image/png;base64,")
                || value.startsWith("data:image/webp;base64,")
                || value.startsWith("https://");
    }

    /** Its own status, since a taken phone number is a conflict too. */
    private static ApiException usernameTaken() {
        return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "This username is taken");
    }

    private static String normalizePhone(String rawPhone) {
        if (rawPhone == null) {
            return null;
        }
        String compact = rawPhone.trim().replaceAll("[\\s-]+", "");
        return compact.isEmpty() ? null : compact;
    }
}
