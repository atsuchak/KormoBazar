package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.BookingRow;
import com.kormobazar.dto.AdminDtos.BookingType;
import com.kormobazar.dto.AdminDtos.CategoryName;
import com.kormobazar.dto.AdminDtos.JobDetails;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.RentalDetails;
import com.kormobazar.dto.AdminDtos.WorkDetails;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AdminBookingRepository;
import com.kormobazar.repository.AdminPaymentRepository;
import com.kormobazar.repository.RentalRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** What admins see of work, job posts and rentals. Nothing here changes a booking. */
@Service
public class AdminBookingService {

    private final AdminBookingRepository bookingRepository;
    private final AdminPaymentRepository paymentRepository;
    private final RentalRepository rentalRepository;

    public AdminBookingService(
            AdminBookingRepository bookingRepository,
            AdminPaymentRepository paymentRepository,
            RentalRepository rentalRepository
    ) {
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
        this.rentalRepository = rentalRepository;
    }

    public Page<BookingRow> getBookings(
            BookingType type, String query, String status, String kind, Long categoryId, LocalDate from, LocalDate to,
            String sort, boolean ascending, int page) {
        return bookingRepository.find(type, query, status, kind, categoryId, from, to, sort, ascending,
                AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    public WorkDetails getWork(Long id) {
        return bookingRepository.findWork(
                find(BookingType.WORK, id), paymentRepository.findPaymentsOf(id), paymentRepository.findPayoutsOf(id));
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
                bookingRepository.findRentalTimeline(id));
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
