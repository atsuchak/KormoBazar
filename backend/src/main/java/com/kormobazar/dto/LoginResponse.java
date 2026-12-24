package com.kormobazar.dto;

/** Login response. The refresh token is sent only as an HttpOnly cookie. */
public record LoginResponse(String accessToken, AuthResponse user) {}
