package com.kormobazar.service;

import com.kormobazar.config.RentalProperties;
import com.kormobazar.dto.Bill;
import com.kormobazar.dto.MachineDtos.Deposit;
import com.kormobazar.dto.MachineDtos.Rental;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.repository.PaymentRepository;
import com.kormobazar.repository.PaymentRepository.Shares;
import com.kormobazar.repository.PayoutRepository;
import com.kormobazar.repository.PayoutRepository.Payout;
import com.kormobazar.repository.RentalRepository.Changed;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.repository.WorkRequestRepository.Booking;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;

/**
 * Shares out paid advances and deposits after cancelled or completed work and rentals. Call it inside the transaction of the change.
 * shortcut: only records and announces the money, since the gateway is a sandbox. Call the refund and payout
 * APIs and mark a payout as sent after their answer before going live.
 */
@Service
public class PayoutService {

    private final PaymentRepository paymentRepository;
    private final PayoutRepository payoutRepository;
    private final WorkRequestRepository workRequestRepository;
    private final NotificationService notifications;
    private final RentalProperties rentalTerms;

    public PayoutService(
            PaymentRepository paymentRepository,
            PayoutRepository payoutRepository,
            WorkRequestRepository workRequestRepository,
            NotificationService notifications,
            RentalProperties rentalTerms
    ) {
        this.paymentRepository = paymentRepository;
        this.payoutRepository = payoutRepository;
        this.workRequestRepository = workRequestRepository;
        this.notifications = notifications;
        this.rentalTerms = rentalTerms;
    }

    /**
     * A customer who cancels gets a part back, and the worker gets a part. When the worker cancels or does not come,
     * all of it goes back. Nothing is paid while other days of the same advance are left, it stays with them.
     */
    void splitAdvance(Booking booking, boolean byCustomer) {
        workRequestRepository.lockGroup(booking.id());
        if (paymentRepository.moveToLastDay(booking.id())) {
            return;
        }
        paymentRepository.findPaid(booking.id()).ifPresent(payment -> {
            if (byCustomer) {
                Shares shares = paymentRepository.findShares(booking.id());
                pay(payment.id(), booking.customerId(), shares.customer());
                pay(payment.id(), booking.workerId(), shares.worker());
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

    /** Like {@link #splitAdvance}, for a rental that did not take place. All of it also goes back when nobody is to blame. */
    void splitDeposit(Changed rental, boolean byRenter) {
        paymentRepository.findPaidDeposit(rental.id()).ifPresent(payment -> {
            if (byRenter) {
                pay(payment.id(), rental.customerId(), BigDecimal.valueOf(rentalTerms.cancelRenterShare()));
                pay(payment.id(), rental.ownerId(), BigDecimal.valueOf(rentalTerms.cancelOwnerShare()));
            } else {
                pay(payment.id(), rental.customerId(), payment.amount());
            }
        });
    }

    /** KormoBazar only keeps the fine for a late return. */
    void payOutDeposit(Changed changed, Rental rental) {
        paymentRepository.findPaidDeposit(changed.id()).ifPresent(payment -> {
            BigDecimal rent = rental.price().add(rental.lateFee());
            if (rental.damage() != null && rental.damage().approved() != null) {
                rent = rent.add(rental.damage().approved());
            }
            Deposit shares = Deposit.afterReturn(payment.amount(), true, rent, rental.lateFine());
            pay(payment.id(), changed.ownerId(), shares.toOwner());
            pay(payment.id(), changed.customerId(), shares.toRenter());
        });
    }

    /** Nothing happens for 0 taka, which a share can be. */
    void pay(Long paymentId, Long userId, BigDecimal amount) {
        if (amount.signum() == 0) {
            return;
        }
        payoutRepository.create(paymentId, userId, amount).ifPresent(payout -> announce(userId, payout));
    }

    /** After the user has saved a bKash number. */
    void sendWaiting(Long userId, String bkashNumber) {
        payoutRepository.sendWaiting(userId, bkashNumber).forEach(payout -> announce(userId, payout));
    }

    private void announce(Long userId, Payout payout) {
        notifications.notify(userId, payout.sent() ? Type.PAYOUT_SENT : Type.PAYOUT_WAITING,
                payout.amount().toPlainString(), payout.linkId());
    }
}
