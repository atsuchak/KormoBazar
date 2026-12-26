package com.kormobazar.service;

import com.kormobazar.dto.ReviewDtos.CreateReview;
import com.kormobazar.dto.ReviewDtos.PendingReview;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.ReviewRepository;
import com.kormobazar.repository.UserRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Both sides may rate each other once after completed work. Rating is optional. */
@Service
public class ReviewService {

    private final UserRepository userRepository;
    private final ReviewRepository reviewRepository;

    public ReviewService(UserRepository userRepository, ReviewRepository reviewRepository) {
        this.userRepository = userRepository;
        this.reviewRepository = reviewRepository;
    }

    public List<PendingReview> getPending(Long userId) {
        requireActive(userId);
        return reviewRepository.findPending(userId);
    }

    public void create(Long userId, CreateReview review) {
        requireActive(userId);
        String comment = review.comment() == null || review.comment().isBlank() ? null : review.comment().trim();
        if (!reviewRepository.save(userId, review, comment)) {
            throw new ApiException(HttpStatus.CONFLICT, "This work cannot be rated");
        }
    }

    private void requireActive(Long userId) {
        if (!userRepository.findById(userId)
                .map(user -> user.isActive() && user.getRole() != UserRole.ADMIN).orElse(false)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account cannot do that");
        }
    }
}
