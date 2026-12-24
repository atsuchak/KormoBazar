package com.kormobazar.service;

import com.kormobazar.exception.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/** Limits login attempts per email so passwords cannot be guessed at speed. */
@Component
public class LoginAttemptLimiter {

    static final int MAX_ATTEMPTS = 5;
    private static final Duration WINDOW = Duration.ofMinutes(15);

    // shortcut: counters live in this process only, move them to shared storage when running several instances.
    private final Map<String, Attempts> attemptsByEmail = new ConcurrentHashMap<>();

    /** Counts the attempt before the password check, so parallel requests cannot slip past the limit. */
    public void recordAttempt(String email) {
        Instant now = Instant.now();
        attemptsByEmail.values().removeIf(attempts -> attempts.resetAt().isBefore(now));
        Attempts current = attemptsByEmail.merge(
                email,
                new Attempts(1, now.plus(WINDOW)),
                (old, first) -> new Attempts(old.count() + 1, old.resetAt())
        );
        if (current.count() > MAX_ATTEMPTS) {
            throw new ApiException(
                    HttpStatus.TOO_MANY_REQUESTS, "Too many login attempts. Please try again in 15 minutes.");
        }
    }

    public void reset(String email) {
        attemptsByEmail.remove(email);
    }

    private record Attempts(int count, Instant resetAt) {}
}
