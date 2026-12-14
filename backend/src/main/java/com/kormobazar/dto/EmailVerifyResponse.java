package com.kormobazar.dto;

/** Response returned after verifying an email confirmation link. */
public record EmailVerifyResponse(Long userId, String email, String message) {}
