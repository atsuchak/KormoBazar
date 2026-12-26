package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.BookingRow;
import com.kormobazar.dto.AdminDtos.BookingType;
import com.kormobazar.dto.AdminDtos.CategoryName;
import com.kormobazar.dto.AdminDtos.JobDetails;
import com.kormobazar.dto.AdminDtos.OverdueRental;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.RentalDetails;
import com.kormobazar.dto.AdminDtos.WorkDetails;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AdminBookingRepository;
import com.kormobazar.repository.AdminPaymentRepository;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.RentalRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** What admins see of work, job posts and rentals. Nothing here changes a booking. */
@Service
public class AdminBookingService {

    private final AdminBookingRepository bookingRepository;
    private final AdminPaymentRepository paymentRepository;
    private final RentalRepository rentalRepository;
    private final AuditRepository auditRepository;
    private final NotificationService notifications;

    public AdminBookingService(
            AdminBookingRepository bookingRepository,
            AdminPaymentRepository paymentRepository,
            RentalRepository rentalRepository,
            AuditRepository auditRepository,
            NotificationService notifications
    ) {
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
        this.rentalRepository = rentalRepository;
        this.auditRepository = auditRepository;
        this.notifications = notifications;
    }

    public Page<BookingRow> getBookings(
            BookingType type, String query, String status, String kind, Long categoryId, LocalDate from, LocalDate to,
            String sort, boolean ascending, int page) {
        return bookingRepository.find(type, query, status, kind, categoryId, from, to, sort, ascending,
                AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public WorkDetails getWork(Long id) {
        return bookingRepository.findWork(
                find(BookingType.WORK, id), paymentRepository.findPaymentsOf(id, null), paymentRepository.findPayoutsOf(id, null));
    }

    public JobDetails getJob(Long id) {
        return bookingRepository.findJob(find(BookingType.JOBS, id));
    }

    public RentalDetails getRental(Long id) {
        BookingRow row = find(BookingType.RENTALS, id);
        return new RentalDetails(
                row,
                bookingRepository.findRentalAddress(id),
                rentalRepository.find(row.provider().id(), id).orElseThrow(AdminBookingService::notFound),
                bookingRepository.findRentalTimeline(id),
                paymentRepository.findPaymentsOf(null, id),
                paymentRepository.findPayoutsOf(null, id),
                bookingRepository.findPhotosAt(id, "HANDOVER"),
                bookingRepository.findPhotosAt(id, "RETURN"));
    }

    public Page<OverdueRental> getOverdue(int page) {
        return bookingRepository.findOverdue(AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    /** Asks the renter to bring the machine back. The rental itself stays as it is. */
    @Transactional
    public RentalDetails remind(Long adminId, Long id, String reason) {
        find(BookingType.RENTALS, id);
        Long renterId = rentalRepository.lockOverdueRenter(id)
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This machine is not overdue"));
        String text = reason.trim();
        if (auditRepository.isRepeated(adminId, AuditAction.REMIND_RENTER, AuditRepository.RENTAL, id, text)) {
            throw new ApiException(HttpStatus.CONFLICT, "This was already sent a moment ago");
        }
        notifications.notify(renterId, Type.RENT_RETURN_REMINDER, text, id);
        auditRepository.save(adminId, AuditAction.REMIND_RENTER, AuditRepository.RENTAL, id, text, null, null);
        return getRental(id);
    }

    public byte[] getRentalPhoto(Long id, UUID photoId) {
        return rentalRepository.findPhoto(find(BookingType.RENTALS, id).provider().id(), id, photoId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Photo not found"));
    }

    public List<CategoryName> getCategories() {
        return bookingRepository.findCategories();
    }

    private BookingRow find(BookingType type, Long id) {
        return bookingRepository.findRow(type, id).orElseThrow(AdminBookingService::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Booking not found");
    }
}
