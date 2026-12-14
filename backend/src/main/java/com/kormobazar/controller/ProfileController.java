package com.kormobazar.controller;

import com.kormobazar.dto.EmailVerifyResponse;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.dto.ProfileResponse;
import com.kormobazar.dto.UpdateAvatarRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.VerifyLocationRequest;
import com.kormobazar.service.ProfileService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for user profile details, email verification links, and PostGIS location verification. */
@RestController
@RequestMapping("/api/profile")
@Validated
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping
    public ResponseEntity<ProfileResponse> getProfile(@RequestParam @Positive Long userId) {
        return ResponseEntity.ok(profileService.getProfile(userId));
    }

    @PutMapping
    public ResponseEntity<ProfileResponse> updateProfile(
            @RequestParam @Positive Long userId,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(profileService.updateProfile(userId, request));
    }

    @PutMapping("/avatar")
    public ResponseEntity<ProfileResponse> updateAvatar(
            @RequestParam @Positive Long userId,
            @Valid @RequestBody UpdateAvatarRequest request
    ) {
        return ResponseEntity.ok(profileService.updateAvatar(userId, request));
    }

    @PutMapping("/location")
    public ResponseEntity<ProfileResponse> verifyLocation(
            @RequestParam @Positive Long userId,
            @Valid @RequestBody VerifyLocationRequest request
    ) {
        return ResponseEntity.ok(profileService.verifyLocation(userId, request));
    }

    @PostMapping("/send-verification-email")
    public ResponseEntity<MessageResponse> sendVerificationEmail(@RequestParam @Positive Long userId) {
        return ResponseEntity.ok(profileService.sendVerificationEmail(userId));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<EmailVerifyResponse> verifyEmail(@RequestParam String token) {
        return ResponseEntity.ok(profileService.verifyEmailToken(token));
    }
}
