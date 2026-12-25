package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.CreateJobRequest;
import com.kormobazar.dto.JobResponses.Job;
import com.kormobazar.dto.JobResponses.JobDetails;
import com.kormobazar.dto.RescheduleJobRequest;
import com.kormobazar.service.JobPostService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Customer side of job posts and applications. */
@RestController
@RequestMapping("/api/customer/jobs")
public class JobPostController {

    private final JobPostService jobPostService;

    public JobPostController(JobPostService jobPostService) {
        this.jobPostService = jobPostService;
    }

    @GetMapping
    public List<Job> list(@CurrentUserId Long userId) {
        return jobPostService.getJobs(userId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Job create(@CurrentUserId Long userId, @Valid @RequestBody CreateJobRequest request) {
        return jobPostService.create(userId, request);
    }

    @GetMapping("/{id}")
    public JobDetails get(@CurrentUserId Long userId, @PathVariable Long id) {
        return jobPostService.getJob(userId, id);
    }

    @PostMapping("/{id}/cancel")
    public JobDetails cancel(@CurrentUserId Long userId, @PathVariable Long id) {
        return jobPostService.cancel(userId, id);
    }

    @PostMapping("/{id}/reschedule")
    public JobDetails reschedule(
            @CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody RescheduleJobRequest request) {
        return jobPostService.reschedule(userId, id, request.startAt());
    }

    @PostMapping("/{id}/applications/{applicationId}/accept")
    public JobDetails accept(@CurrentUserId Long userId, @PathVariable Long id, @PathVariable Long applicationId) {
        return jobPostService.accept(userId, id, applicationId);
    }

    @PostMapping("/{id}/applications/{applicationId}/reject")
    public JobDetails reject(@CurrentUserId Long userId, @PathVariable Long id, @PathVariable Long applicationId) {
        return jobPostService.reject(userId, id, applicationId);
    }
}
