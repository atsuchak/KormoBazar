package com.kormobazar.service;

import com.kormobazar.config.MatchingProperties;
import com.kormobazar.config.MatchingSettings;
import com.kormobazar.dto.BookDaysRequest;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CaseDtos.DisputeDecision;
import com.kormobazar.dto.CreateWorkRequest;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.dto.StartRequest;
import com.kormobazar.dto.WorkRequestResponse;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.JobPostRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.repository.WorkRequestRepository.Booking;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.TreeMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Bookings. A live request goes to nearby online workers in batches, and the customer confirms the one who accepts.
 * A direct one asks a chosen worker, who always has to agree to work for today.
 * Work on a later day waits for the advance payment, see PaymentService. At the listed price that is enough.
 */
@Service
public class WorkRequestService {

    private static final Logger log = LoggerFactory.getLogger(WorkRequestService.class);
    private static final int LIST_LIMIT = 30;
    private static final ZoneId BANGLADESH = ZoneId.of("Asia/Dhaka");
    private static final Duration MAX_LISTED_TIME = Duration.ofHours(12);
    /** Every request rings nearby workers, so repeating it has to be limited. */
    static final int MAX_PER_HOUR = 10;

    private final UserRepository userRepository;
    private final WorkRequestRepository workRequestRepository;
    private final JobPostRepository jobPostRepository;
    private final NotificationService notifications;
    private final PayoutService payouts;
    private final PushService pushService;
    private final MatchingSettings matching;
    private final TransactionTemplate transaction;

    public WorkRequestService(
            UserRepository userRepository,
            WorkRequestRepository workRequestRepository,
            JobPostRepository jobPostRepository,
            NotificationService notifications,
            PayoutService payouts,
            PushService pushService,
            MatchingSettings matching,
            TransactionTemplate transaction
    ) {
        this.userRepository = userRepository;
        this.workRequestRepository = workRequestRepository;
        this.jobPostRepository = jobPostRepository;
        this.notifications = notifications;
        this.payouts = payouts;
        this.pushService = pushService;
        this.matching = matching;
        this.transaction = transaction;
    }

    @Transactional(readOnly = true)
    public List<WorkRequestResponse.Details> getRequests(Long customerId) {
        requireActive(userRepository, customerId, UserRole.CUSTOMER);
        return workRequestRepository.findForCustomer(customerId, LIST_LIMIT);
    }

    /** A live request reaches workers with the next {@link #runMatching()} pass. */
    @Transactional
    public WorkRequestResponse create(Long customerId, CreateWorkRequest request) {
        requireNotSuspended(userRepository, customerId, UserRole.CUSTOMER);
        if (workRequestRepository.countCreatedInLastHour(customerId) >= MAX_PER_HOUR) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again later.");
        }
        LocalDate startDay = dayOf(request.startAt());
        LocalDate today = LocalDate.now(BANGLADESH);
        if (startDay.isBefore(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The work cannot start in the past");
        }
        if (request.workerId() != null) {
            return createDirect(customerId, request, startDay.isAfter(today));
        }
        if (startDay.isAfter(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Live requests are for today only");
        }
        try {
            Long id = workRequestRepository.create(customerId, request)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown kind of work"));
            return new WorkRequestResponse(id, "OPEN");
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "You already have a request in progress");
        }
    }

    /**
     * Books all days or none. Later days share one advance. Today needs none, so the worker is asked for it on its own.
     * Only at the listed price, since a worker can only have one unanswered offer of a customer.
     */
    @Transactional
    public WorkRequestResponse createDays(Long customerId, BookDaysRequest request) {
        requireNotSuspended(userRepository, customerId, UserRole.CUSTOMER);
        CreateWorkRequest work = request.work();
        TreeMap<LocalDate, OffsetDateTime> days = new TreeMap<>();
        days.put(dayOf(work.startAt()), work.startAt());
        request.otherStarts().forEach(start -> days.put(dayOf(start), start));
        if (days.size() != request.otherStarts().size() + 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Choose each day once");
        }
        LocalDate today = LocalDate.now(BANGLADESH);
        if (days.firstKey().isBefore(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The work cannot start in the past");
        }
        if (work.workerId() == null || !isListedPrice(work)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Several days are only possible at the worker's own price");
        }
        if (workRequestRepository.countCreatedInLastHour(customerId) + days.size() > MAX_PER_HOUR) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again later.");
        }
        List<Long> group = new ArrayList<>();
        for (OffsetDateTime start : days.tailMap(today, false).values()) {
            group.add(createDirect(customerId, work.startingAt(start), true).id());
        }
        if (group.size() > 1) {
            workRequestRepository.setGroup(group);
        }
        // After the others, since nothing else can be booked while the worker has not answered.
        if (days.containsKey(today)) {
            createDirect(customerId, work.startingAt(days.get(today)), false);
        }
        return new WorkRequestResponse(group.getFirst(), "AWAITING_PAYMENT");
    }

    private static LocalDate dayOf(OffsetDateTime time) {
        return time.atZoneSameInstant(BANGLADESH).toLocalDate();
    }

    /** A daily price must not buy several days. */
    private boolean isListedPrice(CreateWorkRequest request) {
        return Duration.between(request.startAt(), request.endAt()).compareTo(MAX_LISTED_TIME) <= 0
                && workRequestRepository.findListedTotal(request)
                        .filter(total -> total.compareTo(request.offerAmount()) == 0).isPresent();
    }

    private WorkRequestResponse createDirect(Long customerId, CreateWorkRequest request, boolean advance) {
        Long workerId = request.workerId();
        requireNotSuspended(userRepository, workerId, UserRole.WORKER);
        if (!workRequestRepository.isWithinReach(workerId, request.latitude(), request.longitude())) {
            throw new ApiException(HttpStatus.PRECONDITION_FAILED, "This worker does not travel that far");
        }
        if (!workRequestRepository.isFree(workerId, request.startAt(), request.endAt())) {
            throw new ApiException(HttpStatus.CONFLICT, "This worker already has work at this time");
        }
        Long id;
        try {
            id = workRequestRepository.createDirect(customerId, request)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "This worker does not do that work"));
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.GONE, "This worker has not answered your last booking yet");
        }
        boolean listedPrice = isListedPrice(request);
        if (listedPrice && advance) {
            workRequestRepository.markAutoAccepted(id);
            return new WorkRequestResponse(id, book(id, workerId, customerId));
        }
        if (listedPrice) {
            notifications.notify(workerId, Type.BOOKING_REQUESTED, request.area().trim(), id);
        } else {
            notifications.notify(workerId, Type.PRICE_OFFERED, request.offerAmount().toPlainString(), id);
        }
        return new WorkRequestResponse(id, "REQUESTED");
    }

    /** Takes the slot. Work for today is confirmed at once, a later day waits for the payment. */
    private String book(Long requestId, Long workerId, Long customerId) {
        String status;
        try {
            status = workRequestRepository.holdSlot(requestId, workerId, customerId);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "This worker already has work at this time");
        }
        return "HELD".equals(status) ? confirm(customerId, requestId).status() : status;
    }

    @Transactional
    public WorkRequestResponse confirm(Long customerId, Long requestId) {
        requireActive(userRepository, customerId, UserRole.CUSTOMER);
        Booking booking = workRequestRepository.confirm(requestId, customerId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This request can no longer be confirmed"));
        notifications.notify(booking.workerId(), Type.BOOKING_CONFIRMED, booking.area(), requestId);
        return new WorkRequestResponse(requestId, "CONFIRMED");
    }

    /** Also confirmed work, until the worker starts it. A paid advance is split then. */
    @Transactional
    public WorkRequestResponse cancel(Long customerId, Long requestId, CancelRequest why) {
        requireActive(userRepository, customerId, UserRole.CUSTOMER);
        Booking booking = workRequestRepository.cancel(requestId, customerId)
                .or(() -> workRequestRepository.cancelConfirmed(requestId, customerId))
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This request can no longer be cancelled"));
        saveReason(requestId, why, UserRole.CUSTOMER);
        if (booking.workerId() != null && !isUnknownToWorker(booking)) {
            notifications.notify(booking.workerId(), Type.BOOKING_CANCELLED, booking.area(), requestId);
        }
        payouts.splitAdvance(booking, true);
        giveBackJobPlace(booking);
        return new WorkRequestResponse(requestId, "CANCELLED");
    }

    /** The worker gives up confirmed work. For a live request the search for someone else starts at once. */
    @Transactional
    public void cancelByWorker(Long workerId, Long requestId, CancelRequest why) {
        User worker = requireActive(userRepository, workerId, UserRole.WORKER);
        Booking booking = workRequestRepository.cancelConfirmed(requestId, workerId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This work can no longer be cancelled"));
        saveReason(requestId, why, UserRole.WORKER);
        Optional<Long> next = workRequestRepository.searchAgain(requestId);
        notifications.notify(
                booking.customerId(), next.isPresent() ? Type.REPLACEMENT_SEARCH : Type.WORKER_CANCELLED,
                worker.getFullName(), next.orElse(requestId));
        payouts.splitAdvance(booking, false);
        if (booking.jobPostId() != null) {
            jobPostRepository.withdraw(booking.jobPostId(), workerId);
        }
    }

    /**
     * The worker did not press start in time, so the customer gets all of the advance back. It counts like a
     * cancellation of the worker in the ranking. Nobody checks the report, but the worker
     * can appeal, see AppealService.
     */
    @Transactional
    public WorkRequestResponse reportNoShow(Long customerId, Long requestId) {
        requireActive(userRepository, customerId, UserRole.CUSTOMER);
        Booking booking = workRequestRepository.cancelNoShow(requestId, customerId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This is not possible for this work now"));
        notifications.notify(customerId, Type.WORKER_NO_SHOW, workerName(booking), requestId);
        notifications.notify(booking.workerId(), Type.MARKED_NO_SHOW, booking.area(), requestId);
        payouts.splitAdvance(booking, false);
        if (booking.jobPostId() != null) {
            jobPostRepository.withdraw(booking.jobPostId(), booking.workerId());
        }
        return new WorkRequestResponse(requestId, "CANCELLED");
    }

    private void saveReason(Long requestId, CancelRequest why, UserRole side) {
        if (!why.reason().isFor(side)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This reason is for the other side");
        }
        workRequestRepository.saveCancelReason(
                requestId, why.reason().name(), why.reason() == CancelRequest.Reason.OTHER ? why.note().trim() : null);
    }

    /**
     * The worker is at the place of work, so the booked time runs from now.
     * shortcut: trusts the location the phone sends, compare it with other signals if workers fake it.
     */
    @Transactional
    public void start(Long workerId, Long requestId, StartRequest at) {
        User worker = requireActive(userRepository, workerId, UserRole.WORKER);
        if (!workRequestRepository.isAtPlace(requestId, workerId, at.latitude(), at.longitude())) {
            throw new ApiException(HttpStatus.PRECONDITION_FAILED, "You are not at the place of work yet");
        }
        Booking booking = workRequestRepository.start(requestId, workerId)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This work cannot start now"));
        notifications.notify(booking.customerId(), Type.WORK_STARTED, worker.getFullName(), requestId);
    }

    /** Either side says that the work is done. It is completed once both have said so. */
    @Transactional
    public WorkRequestResponse complete(Long userId, UserRole role, Long requestId) {
        User user = requireActive(userRepository, userId, role);
        Optional<Booking> agreed = workRequestRepository.complete(requestId, userId);
        if (agreed.isPresent()) {
            afterCompletion(agreed.get());
            return new WorkRequestResponse(requestId, "COMPLETED");
        }
        Booking booking = workRequestRepository.submitCompletion(requestId, userId)
                .orElseThrow(WorkRequestService::cannotComplete);
        notifications.notify(otherSide(booking, role), Type.COMPLETION_SUBMITTED, user.getFullName(), requestId);
        return new WorkRequestResponse(requestId, "CONFIRMED");
    }

    private void afterCompletion(Booking booking) {
        // Before the bill is read, since another day may be giving its advance to this one.
        workRequestRepository.lockGroup(booking.id());
        notifications.notify(booking.customerId(), Type.WORK_COMPLETED, workerName(booking), booking.id());
        notifications.notify(booking.workerId(), Type.WORK_COMPLETED, booking.area(), booking.id());
        payouts.payOutAdvance(booking, workRequestRepository.findReceipt(booking.id()).bill());
    }

    /** Silence counts as a yes after some hours. Each booking on its own, so one that fails does not stop the others. */
    @Scheduled(fixedDelay = 60_000)
    public void completeUnanswered() {
        for (Long requestId : workRequestRepository.findUnansweredCompletions()) {
            try {
                transaction.executeWithoutResult(status ->
                        workRequestRepository.completeUnanswered(requestId).ifPresent(this::afterCompletion));
            } catch (RuntimeException ex) {
                log.error("Could not complete request {}", requestId, ex);
            }
        }
    }

    /** The answer when the other side says it is done but it is not. */
    @Transactional
    public WorkRequestResponse rejectCompletion(Long userId, UserRole role, Long requestId) {
        User user = requireActive(userRepository, userId, role);
        Booking booking = workRequestRepository.rejectCompletion(requestId, userId)
                .orElseThrow(WorkRequestService::cannotComplete);
        notifications.notify(otherSide(booking, role), Type.COMPLETION_REJECTED, user.getFullName(), requestId);
        return new WorkRequestResponse(requestId, "CONFIRMED");
    }

    /** The decision of an admin about work that {@code lockDisputed} returned. Nobody new is searched for. */
    void settle(Booking booking, DisputeDecision decision, Long adminId) {
        switch (decision) {
            case COMPLETE, COMPLETE_WITH_EXTRA -> {
                workRequestRepository.completeDisputed(
                        booking.id(), adminId, decision == DisputeDecision.COMPLETE_WITH_EXTRA);
                afterCompletion(booking);
            }
            case CUSTOMER_FAULT -> {
                workRequestRepository.cancelDisputed(booking.id(), booking.customerId());
                payouts.splitAdvance(booking, true);
                giveBackJobPlace(booking);
            }
            case WORKER_FAULT -> {
                workRequestRepository.cancelDisputed(booking.id(), booking.workerId());
                payouts.splitAdvance(booking, false);
                if (booking.jobPostId() != null) {
                    jobPostRepository.withdraw(booking.jobPostId(), booking.workerId());
                }
            }
        }
    }

    private static Long otherSide(Booking booking, UserRole role) {
        return role == UserRole.WORKER ? booking.customerId() : booking.workerId();
    }

    @Transactional
    public void accept(Long workerId, Long dispatchId) {
        User worker = requireNotSuspended(userRepository, workerId, UserRole.WORKER);
        Long requestId = workRequestRepository.lockOpenRequest(dispatchId, workerId)
                .orElseThrow(WorkRequestService::requestGone);
        try {
            workRequestRepository.holdSlot(requestId, workerId, workerId);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "You already have work at this time");
        }
        notifications.notify(
                workRequestRepository.findCustomer(requestId), Type.WORKER_ACCEPTED, worker.getFullName(), requestId);
    }

    /** The worker agrees to a booking made directly with them. The customer does not have to confirm it again. */
    @Transactional
    public void acceptBooking(Long workerId, Long requestId) {
        User worker = requireNotSuspended(userRepository, workerId, UserRole.WORKER);
        Booking booking = workRequestRepository.lockAsked(requestId, workerId)
                .orElseThrow(WorkRequestService::requestGone);
        String status = book(requestId, workerId, booking.customerId());
        notifications.notify(
                booking.customerId(), "CONFIRMED".equals(status) ? Type.WORKER_BOOKED : Type.PAYMENT_NEEDED,
                worker.getFullName(), requestId);
    }

    @Transactional
    public void declineBooking(Long workerId, Long requestId) {
        User worker = requireActive(userRepository, workerId, UserRole.WORKER);
        Booking booking = workRequestRepository.lockAsked(requestId, workerId)
                .orElseThrow(WorkRequestService::requestGone);
        workRequestRepository.declineAsked(requestId, workerId);
        notifications.notify(booking.customerId(), Type.WORKER_DECLINED, worker.getFullName(), requestId);
    }

    @Transactional
    public void decline(Long workerId, Long dispatchId) {
        requireActive(userRepository, workerId, UserRole.WORKER);
        if (!workRequestRepository.decline(dispatchId, workerId)) {
            throw requestGone();
        }
    }

    /** Expires what ran out of time, then offers open requests to the next workers, widening the radius when needed. */
    @Scheduled(fixedDelay = 3000)
    public void runMatching() {
        transaction.executeWithoutResult(status -> workRequestRepository.expireOverdue().forEach(this::afterExpiry));
        workRequestRepository.expireDispatches();
        workRequestRepository.takeAbsentWorkersOffline();
        for (Long requestId : workRequestRepository.findRequestsToDispatch()) {
            MatchingProperties limits = matching.get();
            int radiusKm = limits.radiusStartKm();
            List<Long> asked = workRequestRepository.dispatchNextBatch(requestId, radiusKm);
            while (asked.isEmpty() && radiusKm < limits.radiusMaxKm()) {
                radiusKm = Math.min(radiusKm + limits.radiusStepKm(), limits.radiusMaxKm());
                asked = workRequestRepository.dispatchNextBatch(requestId, radiusKm);
            }
            // The open app finds the request by itself. This wakes a phone where it is closed.
            for (Long workerId : asked) {
                pushService.send(workerId, "WORK_REQUEST", workRequestRepository.findArea(requestId), requestId,
                        Duration.ofSeconds(matching.get().responseWindowSeconds()));
            }
        }
    }

    private void afterExpiry(Booking booking) {
        switch (booking.oldStatus()) {
            case "OPEN" -> notifications.notify(
                    booking.customerId(), Type.NOBODY_FOUND, booking.area(), booking.id());
            case "REQUESTED" -> notifications.notify(
                    booking.customerId(), Type.WORKER_SILENT, workerName(booking), booking.id());
            default -> {
                notifications.notify(booking.customerId(), Type.HOLD_EXPIRED, workerName(booking), booking.id());
                if (!isUnknownToWorker(booking)) {
                    notifications.notify(booking.workerId(), Type.BOOKING_EXPIRED, booking.area(), booking.id());
                }
            }
        }
        giveBackJobPlace(booking);
    }

    /** Booked at the listed price but not paid. The worker hears of it only once it is paid. */
    private static boolean isUnknownToWorker(Booking booking) {
        return booking.autoAccepted() && "AWAITING_PAYMENT".equals(booking.oldStatus());
    }

    private void giveBackJobPlace(Booking booking) {
        if (booking.jobPostId() != null) {
            jobPostRepository.giveBack(booking.jobPostId(), booking.workerId());
        }
    }

    private String workerName(Booking booking) {
        return userRepository.findById(booking.workerId()).map(User::getFullName).orElse("");
    }

    /** For everything that starts something new. A suspended user can only finish what was agreed before. */
    static User requireNotSuspended(UserRepository userRepository, Long userId, UserRole role) {
        User user = requireActive(userRepository, userId, role);
        if (userRepository.lockAndCheckSuspended(userId)) {
            throw suspended();
        }
        return user;
    }

    static ApiException suspended() {
        return new ApiException(HttpStatus.FORBIDDEN, "This account is suspended");
    }

    static User requireActive(UserRepository userRepository, Long userId, UserRole role) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        if (!user.isActive() || user.getRole() != role) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account cannot do that");
        }
        return user;
    }

    private static ApiException cannotComplete() {
        return new ApiException(HttpStatus.CONFLICT, "This work cannot be completed now");
    }

    private static ApiException requestGone() {
        return new ApiException(HttpStatus.CONFLICT, "This request is no longer available");
    }
}
