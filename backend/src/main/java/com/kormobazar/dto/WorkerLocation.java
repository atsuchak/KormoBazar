package com.kormobazar.dto;

/** Where a worker on the way was last seen. Everything is null while the worker has not shared a location. */
public record WorkerLocation(Double latitude, Double longitude, Long secondsAgo) {}
