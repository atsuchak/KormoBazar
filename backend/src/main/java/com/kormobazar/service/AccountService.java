package com.kormobazar.service;

import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.AccountRepository;
import com.kormobazar.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Deletes accounts for good. */
@Service
public class AccountService {

    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final WorkRequestService workRequestService;
    private final JobPostService jobPostService;
    private final MachineService machineService;

    public AccountService(
            UserRepository userRepository,
            AccountRepository accountRepository,
            WorkRequestService workRequestService,
            JobPostService jobPostService,
            MachineService machineService
    ) {
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.workRequestService = workRequestService;
        this.jobPostService = jobPostService;
        this.machineService = machineService;
    }

    /** Refused while someone counts on this user or money is waiting. Whoever waits for an answer hears of it. */
    @Transactional
    public void delete(Long userId) {
        accountRepository.lock(userId);
        User user = userRepository.findById(userId).filter(User::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        // The same email could sign up again. An admin also stands behind entries of the audit log.
        if (user.getSuspendedAt() != null || user.getRole() == UserRole.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account cannot be deleted");
        }
        if (accountRepository.hasActiveWork(userId)) {
            throw new ApiException(HttpStatus.CONFLICT, "Finish or cancel your current work first");
        }
        if (accountRepository.hasWaitingMoney(userId)) {
            throw new ApiException(HttpStatus.PRECONDITION_FAILED, "Add your bKash number first, money is waiting for you");
        }
        if (accountRepository.hasPaymentInReview(userId)) {
            throw new ApiException(HttpStatus.LOCKED, "One of your payments is still being checked");
        }
        if (user.getRole() == UserRole.WORKER) {
            accountRepository.findUnanswered(userId).forEach(id -> workRequestService.declineBooking(userId, id));
        } else if (user.getRole() == UserRole.CUSTOMER) {
            accountRepository.findOpenJobs(userId).forEach(id -> jobPostService.cancel(userId, id));
        }
        machineService.declineAll(userId);
        accountRepository.delete(userId, user.getFullName());
    }
}
