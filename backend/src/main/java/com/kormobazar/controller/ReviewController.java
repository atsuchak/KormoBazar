package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.dto.ReviewDtos.CreateReview;
import com.kormobazar.dto.ReviewDtos.PendingReview;
import com.kormobazar.service.ReviewService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Ratings after completed work, the same for customers and workers. */
@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/pending")
    public List<PendingReview> getPending(@CurrentUserId Long userId) {
        return reviewService.getPending(userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse create(@CurrentUserId Long userId, @Valid @RequestBody CreateReview review) {
        reviewService.create(userId, review);
        return new MessageResponse("Thank you for the rating");
    }
}
