package com.kormobazar.exception;

import org.springframework.http.HttpStatus;

/** Application-level HTTP error with explicit status code. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
