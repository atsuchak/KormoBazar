package com.kormobazar.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Asks for a password reset link. */
public record ForgotPasswordRequest(@NotBlank @Email @Size(max = 150) String email) {}
