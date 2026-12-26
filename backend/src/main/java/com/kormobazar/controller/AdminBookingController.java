package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.AdminDtos.BookingRow;
import com.kormobazar.dto.AdminDtos.BookingType;
import com.kormobazar.dto.AdminDtos.CategoryName;
import com.kormobazar.dto.AdminDtos.JobDetails;
import com.kormobazar.dto.AdminDtos.OverdueRental;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.Reason;
import com.kormobazar.dto.AdminDtos.RentalDetails;
import com.kormobazar.dto.AdminDtos.WorkDetails;
import com.kormobazar.service.AdminBookingService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Bookings in the admin panel. Nothing here changes one. SecurityConfig checks the role in the database before any of this runs. */
@RestController
@RequestMapping("/api/admin")
public class AdminBookingController {

    private static final int MAX_PAGE = 100_000;

    private final AdminBookingService bookingService;

    public AdminBookingController(AdminBookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping("/{type:work|jobs|rentals}")
    public Page<BookingRow> getBookings(
            @PathVariable String type,
            @RequestParam(defaultValue = "") @Size(max = 100) String q,
            @RequestParam(required = false) @Size(max = 30) String status,
            @RequestParam(required = false) @Size(max = 30) String kind,
            @RequestParam(required = false) Long category,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(defaultValue = "created") String sort,
            @RequestParam(defaultValue = "false") boolean asc,
            @RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page
    ) {
        return bookingService.getBookings(BookingType.valueOf(type.toUpperCase(Locale.ROOT)),
                q, status, kind, category, from, to, sort, asc, page);
    }

    @GetMapping("/work/{id}")
    public WorkDetails getWork(@PathVariable Long id) {
        return bookingService.getWork(id);
    }

    @GetMapping("/jobs/{id}")
    public JobDetails getJob(@PathVariable Long id) {
        return bookingService.getJob(id);
    }

    /** Machines that are still with a renter after the end. */
    @GetMapping("/rentals/overdue")
    public Page<OverdueRental> getOverdue(@RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page) {
        return bookingService.getOverdue(page);
    }

    @GetMapping("/rentals/{id}")
    public RentalDetails getRental(@PathVariable Long id) {
        return bookingService.getRental(id);
    }

    @PostMapping("/rentals/{id}/remind")
    public RentalDetails remind(@CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody Reason body) {
        return bookingService.remind(adminId, id, body.reason());
    }

    @GetMapping("/rentals/{id}/photos/{photoId}")
    public ResponseEntity<byte[]> getRentalPhoto(@PathVariable Long id, @PathVariable UUID photoId) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(bookingService.getRentalPhoto(id, photoId));
    }

    @GetMapping("/categories")
    public List<CategoryName> getCategories() {
        return bookingService.getCategories();
    }
}
