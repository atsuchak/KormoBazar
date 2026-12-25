package com.kormobazar.service;

import com.kormobazar.config.MatchingProperties;
import com.kormobazar.dto.Bill;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.repository.PaymentRepository;
import com.kormobazar.repository.PayoutRepository;
import com.kormobazar.repository.PayoutRepository.Payout;
import com.kormobazar.repository.WorkRequestRepository.Booking;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;

/**
 * Shares out paid advances after cancelled or completed work. Call it inside the transaction of the change.
 * shortcut: only records and announces the money, since the gateway is a sandbox. Call the refund and payout
 * APIs and mark a payout as sent after their answer before going live.
 */
@Service
public class PayoutService {

    private final PaymentRepository paymentRepository;
    private final PayoutRepository payoutRepository;
    private final NotificationService notifications;
    private final MatchingProperties matching;

    public PayoutService(
            PaymentRepository paymentRepository,
            PayoutRepository payoutRepository,
            NotificationService notifications,
            MatchingProperties matching
    ) {
        this.paymentRepository = paymentRepository;
        this.payoutRepository = payoutRepository;
        this.notifications = notifications;
        this.matching = matching;
    }

    /** A customer who cancels gets a part back, and the worker gets a part. When the worker cancels or does not come, all of it goes back. */
    void splitAdvance(Booking booking, boolean byCustomer) {
        paymentRepository.findPaid(booking.id()).ifPresent(payment -> {
            if (byCustomer) {
                pay(payment.id(), booking.customerId(), BigDecimal.valueOf(matching.cancelCustomerShare()));
                pay(payment.id(), booking.workerId(), BigDecimal.valueOf(matching.cancelWorkerShare()));
            } else {
                pay(payment.id(), booking.customerId(), payment.amount());
            }
        });
    }

    /** KormoBazar keeps nothing of completed work. What is more than the bill goes back to the customer. */
    void payOutAdvance(Booking booking, Bill bill) {
        paymentRepository.findPaid(booking.id()).ifPresent(payment -> {
            pay(payment.id(), booking.workerId(), bill.advanceCredit());
            BigDecimal rest = payment.amount().subtract(bill.advanceCredit());
            if (rest.signum() > 0) {
                pay(payment.id(), booking.customerId(), rest);
            }
        });
    }

    void pay(Long paymentId, Long userId, BigDecimal amount) {
        payoutRepository.create(paymentId, userId, amount).ifPresent(payout -> announce(userId, payout));
    }

    /** After the user has saved a bKash number. */
    void sendWaiting(Long userId, String bkashNumber) {
        payoutRepository.sendWaiting(userId, bkashNumber).forEach(payout -> announce(userId, payout));
    }

    private void announce(Long userId, Payout payout) {
        notifications.notify(userId, payout.sent() ? Type.PAYOUT_SENT : Type.PAYOUT_WAITING,
                payout.amount().toPlainString(), payout.requestId());
    }
}
