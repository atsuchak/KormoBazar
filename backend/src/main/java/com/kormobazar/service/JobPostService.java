package com.kormobazar.service;

import com.kormobazar.dto.CreateJobRequest;
import com.kormobazar.dto.JobResponses.Job;
import com.kormobazar.dto.JobResponses.JobDetails;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.JobPostRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkRequestRepository;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Job posts of a customer. Accepting an application books that worker, who does not have to confirm again. */
@Service
public class JobPostService {

    private static final int LIST_LIMIT = 30;

    private final UserRepository userRepository;
    private final JobPostRepository jobPostRepository;
    private final WorkRequestRepository workRequestRepository;
    private final NotificationService notifications;

    public JobPostService(
            UserRepository userRepository,
            JobPostRepository jobPostRepository,
            WorkRequestRepository workRequestRepository,
            NotificationService notifications
    ) {
        this.userRepository = userRepository;
        this.jobPostRepository = jobPostRepository;
        this.workRequestRepository = workRequestRepository;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<Job> getJobs(Long customerId) {
        requireCustomer(customerId);
        return jobPostRepository.findForCustomer(customerId, LIST_LIMIT);
    }

    @Transactional(readOnly = true)
    public JobDetails getJob(Long customerId, Long jobId) {
        requireCustomer(customerId);
        return details(customerId, jobId);
    }

    @Transactional
    public Job create(Long customerId, CreateJobRequest request) {
        // Workers who are taken call the customer, so a post without a number is of no use to them.
        if (requireNotSuspended(customerId).getPhone() == null) {
            throw new ApiException(HttpStatus.PRECONDITION_FAILED, "Add your phone number first");
        }
        if (jobPostRepository.countCreatedInLastHour(customerId) >= WorkRequestService.MAX_PER_HOUR) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many posts. Try again later.");
        }
        Long id = jobPostRepository.create(customerId, request)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown kind of work"));
        return find(customerId, id);
    }

    /** Stops new applications. Workers who are already booked stay booked. */
    @Transactional
    public JobDetails cancel(Long customerId, Long jobId) {
        Job job = lockOwn(customerId, jobId);
        if (!isActive(job) && !isUnfilled(job)) {
            throw new ApiException(HttpStatus.GONE, "This post is already closed");
        }
        for (Long workerId : jobPostRepository.close(jobId)) {
            notifications.notify(workerId, Type.APPLICATION_REJECTED, job.title(), jobId);
        }
        return details(customerId, jobId);
    }

    /** Puts a post back in the marketplace when its start has passed with free places. */
    @Transactional
    public JobDetails reschedule(Long customerId, Long jobId, OffsetDateTime startAt) {
        requireNotSuspended(customerId);
        Job job = lockOwn(customerId, jobId);
        requireVisible(job);
        if (!isUnfilled(job)) {
            throw new ApiException(HttpStatus.GONE, "The time of this post can no longer be changed");
        }
        jobPostRepository.reschedule(jobId, startAt);
        for (Long workerId : jobPostRepository.findPendingWorkers(jobId)) {
            notifications.notify(workerId, Type.JOB_TIME_CHANGED, job.title(), jobId);
        }
        return details(customerId, jobId);
    }

    @Transactional
    public JobDetails accept(Long customerId, Long jobId, Long applicationId) {
        requireNotSuspended(customerId);
        Job job = lockOwn(customerId, jobId);
        requireVisible(job);
        if (!isActive(job) || job.workersLeft() == 0) {
            throw new ApiException(HttpStatus.GONE, "This post needs no more workers");
        }
        Long workerId = answer(jobId, applicationId, "ACCEPTED");
        WorkRequestService.requireNotSuspended(userRepository, workerId, UserRole.WORKER);
        boolean confirmed;
        Long bookingId;
        try {
            bookingId = workRequestRepository.createForJob(jobId, workerId);
            // Today's work needs no payment, so the hold becomes a booking at once.
            confirmed = "HELD".equals(workRequestRepository.holdSlot(bookingId, workerId, customerId))
                    && workRequestRepository.confirm(bookingId, customerId).isPresent();
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "This worker already has work at this time");
        }
        jobPostRepository.updateFilled(jobId);
        notifications.notify(
                workerId, confirmed ? Type.APPLICATION_CONFIRMED : Type.APPLICATION_ACCEPTED, job.title(), bookingId);
        return details(customerId, jobId);
    }

    @Transactional
    public JobDetails reject(Long customerId, Long jobId, Long applicationId) {
        Job job = lockOwn(customerId, jobId);
        notifications.notify(
                answer(jobId, applicationId, "REJECTED"), Type.APPLICATION_REJECTED, job.title(), jobId);
        return details(customerId, jobId);
    }

    private Long answer(Long jobId, Long applicationId, String status) {
        return jobPostRepository.answer(jobId, applicationId, status)
                .orElseThrow(() -> new ApiException(HttpStatus.GONE, "This application was already answered"));
    }

    /** The post as it is after waiting for other answers to it. */
    private Job lockOwn(Long customerId, Long jobId) {
        requireCustomer(customerId);
        find(customerId, jobId);
        jobPostRepository.lock(jobId);
        return find(customerId, jobId);
    }

    private JobDetails details(Long customerId, Long jobId) {
        return new JobDetails(find(customerId, jobId), jobPostRepository.findApplicants(jobId));
    }

    private Job find(Long customerId, Long jobId) {
        return jobPostRepository.find(customerId, jobId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job post not found"));
    }

    private void requireCustomer(Long customerId) {
        WorkRequestService.requireActive(userRepository, customerId, UserRole.CUSTOMER);
    }

    private User requireNotSuspended(Long customerId) {
        return WorkRequestService.requireNotSuspended(userRepository, customerId, UserRole.CUSTOMER);
    }

    /** Nobody new can be booked while an admin has it hidden. It can still be closed. */
    private static void requireVisible(Job job) {
        if (job.hiddenReason() != null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This post is hidden");
        }
    }

    private static boolean isUnfilled(Job job) {
        return "UNFILLED".equals(job.status());
    }

    private static boolean isActive(Job job) {
        return List.of("OPEN", "PARTIALLY_FILLED", "FILLED").contains(job.status());
    }
}
