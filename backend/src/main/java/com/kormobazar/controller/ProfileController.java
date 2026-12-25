package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.EmailVerifyResponse;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.dto.ProfileResponse;
import com.kormobazar.dto.UpdateAvatarRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.VerifyLocationRequest;
import com.kormobazar.service.AccountService;
import com.kormobazar.service.ProfileService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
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
public class ProfileController {

    private final ProfileService profileService;
    private final AccountService accountService;

    public ProfileController(ProfileService profileService, AccountService accountService) {
        this.profileService = profileService;
        this.accountService = accountService;
    }

    @GetMapping
    public ResponseEntity<ProfileResponse> getProfile(@CurrentUserId Long userId) {
        return ResponseEntity.ok(profileService.getProfile(userId));
    }

    @PutMapping
    public ResponseEntity<ProfileResponse> updateProfile(
            @CurrentUserId Long userId,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(profileService.updateProfile(userId, request));
    }

    /** Cannot be undone. */
    @DeleteMapping
    public MessageResponse deleteAccount(@CurrentUserId Long userId) {
        accountService.delete(userId);
        return new MessageResponse("Your account has been deleted.");
    }

    @PutMapping("/avatar")
    public ResponseEntity<ProfileResponse> updateAvatar(
            @CurrentUserId Long userId,
            @Valid @RequestBody UpdateAvatarRequest request
    ) {
        return ResponseEntity.ok(profileService.updateAvatar(userId, request));
    }

    @PutMapping("/location")
    public ResponseEntity<ProfileResponse> verifyLocation(
            @CurrentUserId Long userId,
            @Valid @RequestBody VerifyLocationRequest request
    ) {
        return ResponseEntity.ok(profileService.verifyLocation(userId, request));
    }

    @PostMapping("/send-verification-email")
    public ResponseEntity<MessageResponse> sendVerificationEmail(@CurrentUserId Long userId) {
        return ResponseEntity.ok(profileService.sendVerificationEmail(userId));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<EmailVerifyResponse> verifyEmail(@RequestParam String token) {
        return ResponseEntity.ok(profileService.verifyEmailToken(token));
    }
}
