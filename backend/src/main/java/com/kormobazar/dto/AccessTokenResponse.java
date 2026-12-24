package com.kormobazar.dto;

/** Response returned after exchanging the refresh cookie for a new access token. */
public record AccessTokenResponse(String accessToken) {}
