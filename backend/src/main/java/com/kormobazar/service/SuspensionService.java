package com.kormobazar.service;

import com.kormobazar.dto.CancelRequest;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.AccountRepository;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.repository.WorkerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Closes what a user has open but nobody has agreed to yet. Work and rentals that both sides agreed to go on. */
@Service
public class SuspensionService {

    private static final CancelRequest WHY = new CancelRequest(CancelRequest.Reason.OTHER, "Closed by KormoBazar");

    private final AccountRepository accountRepository;
    private final WorkerRepository workerRepository;
    private final WorkRequestRepository workRequestRepository;
    private final WorkRequestService workRequestService;
    private final JobPostService jobPostService;
    private final MachineService machineService;

    public SuspensionService(
            AccountRepository accountRepository,
            WorkerRepository workerRepository,
            WorkRequestRepository workRequestRepository,
            WorkRequestService workRequestService,
            JobPostService jobPostService,
            MachineService machineService
    ) {
        this.accountRepository = accountRepository;
        this.workerRepository = workerRepository;
        this.workRequestRepository = workRequestRepository;
        this.workRequestService = workRequestService;
        this.jobPostService = jobPostService;
        this.machineService = machineService;
    }

    /** Needs the locks of {@link AccountRepository#lock}, so nothing is accepted or added meanwhile. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void closeOpen(User user) {
        Long id = user.getId();
        if (user.getRole() == UserRole.WORKER) {
            workerRepository.goOffline(id);
            workRequestRepository.closePendingFor(id);
            accountRepository.findUnanswered(id).forEach(request -> workRequestService.declineBooking(id, request));
        } else if (user.getRole() == UserRole.CUSTOMER) {
            accountRepository.findWaitingRequests(id).forEach(request -> workRequestService.cancel(id, request, WHY));
            accountRepository.findUnfinishedJobs(id).forEach(job -> jobPostService.cancel(id, job));
            accountRepository.findWaitingRentals(id).forEach(rental -> machineService.cancel(id, rental, WHY));
        }
        machineService.declineAll(id);
    }
}
