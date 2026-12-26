package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Counts;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.PaymentDetails;
import com.kormobazar.dto.AdminDtos.PaymentRow;
import com.kormobazar.dto.AdminDtos.PaymentTotals;
import com.kormobazar.dto.AdminDtos.PayoutRow;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AdminPaymentRepository;
import com.kormobazar.repository.AdminPaymentRepository.InReview;
import com.kormobazar.repository.AppealRepository;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.ContactRepository;
import com.kormobazar.repository.DamageRepository;
import com.kormobazar.repository.DisputeRepository;
import com.kormobazar.repository.OwnerAppealRepository;
import com.kormobazar.repository.RentalRepository;
import com.kormobazar.repository.ReportRepository;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** What admins see of the money, and their decision about a payment in review. It never confirms the booking. */
@Service
public class AdminPaymentService {

    private final AdminPaymentRepository paymentRepository;
    private final AuditRepository auditRepository;
    private final ReportRepository reportRepository;
    private final DisputeRepository disputeRepository;
    private final AppealRepository appealRepository;
    private final DamageRepository damageRepository;
    private final OwnerAppealRepository ownerAppealRepository;
    private final RentalRepository rentalRepository;
    private final ContactRepository contactRepository;
    private final PayoutService payouts;
    private final NotificationService notifications;

    public AdminPaymentService(
            AdminPaymentRepository paymentRepository,
            AuditRepository auditRepository,
            ReportRepository reportRepository,
            DisputeRepository disputeRepository,
            AppealRepository appealRepository,
            DamageRepository damageRepository,
            OwnerAppealRepository ownerAppealRepository,
            RentalRepository rentalRepository,
            ContactRepository contactRepository,
            PayoutService payouts,
            NotificationService notifications
    ) {
        this.paymentRepository = paymentRepository;
        this.auditRepository = auditRepository;
        this.reportRepository = reportRepository;
        this.disputeRepository = disputeRepository;
        this.appealRepository = appealRepository;
        this.damageRepository = damageRepository;
        this.ownerAppealRepository = ownerAppealRepository;
        this.rentalRepository = rentalRepository;
        this.contactRepository = contactRepository;
        this.payouts = payouts;
        this.notifications = notifications;
    }

    public Page<PaymentRow> getPayments(
            String query, String status, LocalDate from, LocalDate to, String sort, boolean ascending, int page) {
        return paymentRepository.findPayments(
                query, status, from, to, sort, ascending, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public Page<PayoutRow> getPayouts(
            String query, String status, LocalDate from, LocalDate to, String sort, boolean ascending, int page) {
        return paymentRepository.findPayouts(
                query, status, from, to, sort, ascending, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public PaymentDetails getPayment(Long id) {
        return paymentRepository.findPayment(id).orElseThrow(AdminPaymentService::notFound);
    }

    public PaymentTotals getTotals(LocalDate from, LocalDate to) {
        return paymentRepository.findTotals(from, to);
    }

    public Counts getCounts() {
        return new Counts(paymentRepository.countInReview(), reportRepository.countOpen(),
                disputeRepository.countOpen(), appealRepository.countOpen(),
                damageRepository.countOpen(), ownerAppealRepository.countOpen(), rentalRepository.countNotBack(),
                contactRepository.countOpen());
    }

    /** Everything that arrived goes back, also when it is not the amount the app asked for. */
    @Transactional
    public PaymentDetails refund(Long adminId, Long id, String reason) {
        InReview payment = lockInReview(id);
        if (payment.refundable() == null) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "The amount that arrived is not known, so it cannot be refunded here");
        }
        paymentRepository.setStatus(id, "REFUNDED");
        payouts.pay(id, payment.payerId(), payment.refundable());
        auditRepository.save(adminId, AuditAction.REFUND_PAYMENT, AuditRepository.PAYMENT, id, reason.trim(),
                Map.of("status", payment.status()), Map.of("status", "REFUNDED", "refund", payment.refundable()));
        return getPayment(id);
    }

    /** For a payment that was not valid, so there is nothing to send back. */
    @Transactional
    public PaymentDetails close(Long adminId, Long id, String reason) {
        InReview payment = lockInReview(id);
        paymentRepository.setStatus(id, "CLOSED");
        notifications.notify(payment.payerId(), Type.PAYMENT_CLOSED, payment.amount().toPlainString(), payment.linkId());
        auditRepository.save(adminId, AuditAction.CLOSE_PAYMENT, AuditRepository.PAYMENT, id, reason.trim(),
                Map.of("status", payment.status()), Map.of("status", "CLOSED"));
        return getPayment(id);
    }

    private InReview lockInReview(Long id) {
        InReview payment = paymentRepository.lock(id).orElseThrow(AdminPaymentService::notFound);
        if (!"NEEDS_REVIEW".equals(payment.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "This payment does not wait for a decision");
        }
        return payment;
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Payment not found");
    }
}
