package com.kormobazar.service;

import com.kormobazar.config.PaymentProperties;
import com.kormobazar.config.RentalProperties;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.PaymentRepository;
import com.kormobazar.repository.PaymentRepository.Payable;
import com.kormobazar.repository.PaymentRepository.Payment;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.repository.WorkRequestRepository.Booking;
import com.kormobazar.service.SslCommerzClient.Verified;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * The advance that confirms a booking for a later day, and the deposit that confirms a rental. Only the gateway's own answer counts, never the redirect.
 * shortcut: when the customer closes the page and SSLCommerz cannot reach the ipn address, nobody asks again.
 * Query the gateway for old INITIATED payments before going live.
 */
@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final int MAX_TRIES = 10;

    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final WorkRequestRepository workRequestRepository;
    private final MachineService machineService;
    private final NotificationService notifications;
    private final PayoutService payouts;
    private final SslCommerzClient gateway;
    private final PaymentProperties payment;
    private final RentalProperties rentalTerms;
    private final TransactionTemplate transaction;

    public PaymentService(
            UserRepository userRepository,
            PaymentRepository paymentRepository,
            WorkRequestRepository workRequestRepository,
            MachineService machineService,
            NotificationService notifications,
            PayoutService payouts,
            SslCommerzClient gateway,
            PaymentProperties payment,
            RentalProperties rentalTerms,
            TransactionTemplate transaction
    ) {
        this.userRepository = userRepository;
        this.paymentRepository = paymentRepository;
        this.workRequestRepository = workRequestRepository;
        this.machineService = machineService;
        this.notifications = notifications;
        this.payouts = payouts;
        this.gateway = gateway;
        this.payment = payment;
        this.rentalTerms = rentalTerms;
        this.transaction = transaction;
    }

    /** What a finished visit to the gateway led to. The app shows it on the booking. */
    public enum Result { SUCCESS, REFUNDED, REVIEW, FAILED }

    /** Returns the address of the payment page. */
    public String start(Long customerId, Long requestId) {
        return open(customerId, requestId, null);
    }

    /** The same for the deposit of a rental. */
    public String startDeposit(Long customerId, Long rentalId) {
        return open(customerId, null, rentalId);
    }

    /** One of the last two ids is null. */
    private String open(Long customerId, Long requestId, Long rentalId) {
        User customer = WorkRequestService.requireActive(userRepository, customerId, UserRole.CUSTOMER);
        if (!payment.isConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Online payment is not set up yet");
        }
        Payable booking = (rentalId == null
                ? paymentRepository.findPayable(requestId, customerId)
                : paymentRepository.findPayableRental(rentalId, customerId, BigDecimal.valueOf(rentalTerms.deposit())))
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This booking can no longer be paid"));
        if (paymentRepository.countFor(requestId, rentalId) >= MAX_TRIES) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many payment attempts");
        }
        // SSLCommerz takes at most 30 characters.
        String tranId = "KB" + UUID.randomUUID().toString().replace("-", "").substring(0, 28);
        BigDecimal amount = booking.amount();
        // Saved first, so money can never arrive for a payment nobody knows.
        paymentRepository.create(requestId, rentalId, customerId, tranId, amount);
        return gateway.openSession(
                tranId, amount, customer.getFullName(), customer.getEmail(), customer.getPhone(), booking.area());
    }

    /** Safe to call many times for one payment, which SSLCommerz does. */
    public Result complete(String tranId, String valId) {
        if (valId == null || valId.isBlank() || !payment.isConfigured()) {
            return Result.FAILED;
        }
        Verified verified = gateway.verify(valId).orElse(null);
        if (verified == null || !verified.tranId().equals(tranId)) {
            return Result.FAILED;
        }
        return transaction.execute(status -> settle(verified));
    }

    private Result settle(Verified verified) {
        Payment open = paymentRepository.lock(verified.tranId()).orElse(null);
        if (open == null) {
            log.error("SSLCommerz reports a payment this app did not start: {}", verified.tranId());
            return Result.FAILED;
        }
        if ("PAID".equals(open.status())) {
            return Result.SUCCESS;
        }
        if ("REFUNDED".equals(open.status())) {
            return Result.REFUNDED;
        }
        if ("NEEDS_REVIEW".equals(open.status())) {
            return Result.REVIEW;
        }
        if ("CLOSED".equals(open.status())) {
            return Result.FAILED;
        }
        boolean valid = !verified.risky()
                && "BDT".equals(verified.currency()) && verified.amount().compareTo(open.amount()) >= 0;
        // Too late, paid twice or cancelled meanwhile: the money goes back and the slot is not touched.
        boolean rental = open.rentalId() != null;
        List<Booking> bookings = valid && !rental
                ? workRequestRepository.confirmPaid(open.requestId(), open.payerId())
                : List.of();
        boolean confirmed = !bookings.isEmpty()
                || valid && rental && machineService.confirmPaid(open.rentalId(), open.payerId());
        paymentRepository.finish(confirmed ? "PAID" : valid ? "REFUNDED" : "NEEDS_REVIEW", verified);
        if (valid && !confirmed) {
            payouts.pay(open.id(), open.payerId(), open.amount());
            return Result.REFUNDED;
        }
        if (!confirmed) {
            log.warn("Payment {} needs a review", verified.tranId());
            notifications.notify(open.payerId(), Type.PAYMENT_REVIEW, open.amount().toPlainString(),
                    rental ? -open.rentalId() : open.requestId());
            return Result.REVIEW;
        }
        if (!rental) {
            workRequestRepository.lockGroup(open.requestId());
            paymentRepository.moveToLastDay(open.requestId());
            // One message for all days, about the day that has the advance, since the email shows it.
            Booking work = bookings.getFirst();
            notifications.notify(work.workerId(), Type.BOOKING_CONFIRMED, work.area(),
                    paymentRepository.findLink(verified.tranId()).orElseThrow());
        }
        return Result.SUCCESS;
    }

    public void fail(String tranId) {
        paymentRepository.markFailed(tranId);
    }

    /** The page of the booking or rental, or the list when the payment is unknown. */
    public String returnUrl(String tranId, String result) {
        return payment.publicUrl() + paymentRepository.findLink(tranId)
                .map(id -> (id < 0 ? "/rentals/" + -id : "/requests/" + id) + "?payment=" + result)
                .orElse("/requests");
    }
}
