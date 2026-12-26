package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.BookingType;
import com.kormobazar.dto.AdminDtos.Person;
import com.kormobazar.repository.AdminBookingRepository;
import com.kormobazar.repository.AdminPaymentRepository;
import com.kormobazar.repository.AuditRepository;
import java.io.IOException;
import java.io.Writer;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** The lists of the admin panel as CSV, without exact addresses and with masked bKash numbers. */
@Service
public class ExportService {

    public enum List { WORK, JOBS, RENTALS, PAYMENTS, PAYOUTS }

    /** The same filters as the list on the screen. Kind and category only count for bookings. */
    public record Filters(String query, String status, String kind, Long category, LocalDate from, LocalDate to) {}

    private final AdminBookingRepository bookingRepository;
    private final AdminPaymentRepository paymentRepository;
    private final AuditRepository auditRepository;
    private final TransactionTemplate reading;

    public ExportService(
            AdminBookingRepository bookingRepository,
            AdminPaymentRepository paymentRepository,
            AuditRepository auditRepository,
            PlatformTransactionManager transactions
    ) {
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
        this.auditRepository = auditRepository;
        this.reading = new TransactionTemplate(transactions);
        this.reading.setReadOnly(true);
    }

    /** Saved before the first row leaves the server, so there is no export without an entry. */
    public void log(Long adminId, List list, Filters filters) {
        Map<String, Object> used = new LinkedHashMap<>();
        used.put("list", list.name());
        putIfSet(used, "search", filters.query().isBlank() ? null : filters.query().trim());
        putIfSet(used, "status", filters.status());
        putIfSet(used, "kind", filters.kind());
        putIfSet(used, "category", filters.category());
        putIfSet(used, "from", filters.from());
        putIfSet(used, "to", filters.to());
        auditRepository.save(adminId, AuditAction.EXPORT_DATA, AuditRepository.EXPORT, 0L, "CSV export", null, used);
    }

    public void write(List list, Filters filters, Writer out) throws IOException {
        CsvWriter csv = new CsvWriter(out);
        reading.executeWithoutResult(status -> {
            switch (list) {
                case PAYMENTS -> writePayments(filters, csv);
                case PAYOUTS -> writePayouts(filters, csv);
                default -> writeBookings(BookingType.valueOf(list.name()), filters, csv);
            }
        });
        out.flush();
    }

    private void writeBookings(BookingType type, Filters filters, CsvWriter csv) {
        csv.row("ID", "Kind", "Title", "Category", "Customer ID", "Customer", "Provider ID", "Provider", "Status",
                "Amount BDT", "Start", "End", "Created");
        bookingRepository.forEach(type, filters.query(), filters.status(), filters.kind(), filters.category(),
                filters.from(), filters.to(), row -> csv.row(
                        row.id(), row.kind(), row.title(), row.category(), id(row.customer()), name(row.customer()),
                        id(row.provider()), name(row.provider()), row.status(), row.amount(), row.startAt(), row.endAt(),
                        row.createdAt()));
    }

    private void writePayments(Filters filters, CsvWriter csv) {
        csv.row("ID", "Booking ID", "Rental ID", "Payer ID", "Payer", "Status", "Amount BDT", "Amount that arrived", "Date");
        paymentRepository.forEachPayment(filters.query(), filters.status(), filters.from(), filters.to(), row -> csv.row(
                row.id(), row.requestId(), row.rentalId(), id(row.payer()), name(row.payer()), row.status(), row.amount(),
                row.gatewayAmount(), row.date()));
    }

    private void writePayouts(Filters filters, CsvWriter csv) {
        csv.row("ID", "Payment ID", "Booking ID", "Rental ID", "User ID", "User", "Type", "Status", "Amount BDT", "bKash", "Created",
                "Recorded (sandbox, not sent)");
        paymentRepository.forEachPayout(filters.query(), filters.status(), filters.from(), filters.to(), row -> csv.row(
                row.id(), row.paymentId(), row.requestId(), row.rentalId(), id(row.user()), name(row.user()),
                row.refund() ? "Refund" : row.rentalId() == null ? "Worker" : "Owner", row.status(), row.amount(), row.bkashNumber(), row.createdAt(),
                row.recordedAt()));
    }

    private static Long id(Person person) {
        return person == null ? null : person.id();
    }

    private static String name(Person person) {
        return person == null ? null : person.name();
    }

    private static void putIfSet(Map<String, Object> values, String name, Object value) {
        if (value != null) {
            values.put(name, value.toString());
        }
    }
}
