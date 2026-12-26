package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.kormobazar.dto.Bill;
import com.kormobazar.dto.NotificationResponses.Notification;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.repository.WorkRequestRepository.Receipt;
import com.kormobazar.service.NotificationService.Saved;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** Workers read few emails, so only an advance booking and the customer's invoice are sent. */
class NotificationEmailTest {

    private static final Long CUSTOMER = 1L;
    private static final Long WORKER = 2L;

    private final WorkRequestRepository bookings = mock(WorkRequestRepository.class);
    private final ResendEmailService emails = mock(ResendEmailService.class);
    private final NotificationService service = new NotificationService(null, bookings, null, emails, null, null);

    @Test
    void workForTodayAndApplicationsSendNoEmail() {
        when(bookings.findReceipt(7L)).thenReturn(receipt(null));
        for (Type type : new Type[] {Type.BOOKING_CONFIRMED, Type.APPLICATION_CONFIRMED, Type.APPLICATION_ACCEPTED}) {
            service.email(news(WORKER, type));
        }
        verifyNoMoreInteractions(emails);
    }

    @Test
    void paidAdvanceBookingGoesToBothEvenWhenOneFails() {
        Receipt receipt = receipt("500");
        when(bookings.findReceipt(7L)).thenReturn(receipt);
        doThrow(new ApiException(HttpStatus.BAD_GATEWAY, "Down")).when(emails).sendAdvanceBooked(receipt, true);
        service.email(news(WORKER, Type.BOOKING_CONFIRMED));
        verify(emails).sendAdvanceBooked(receipt, true);
        verify(emails).sendAdvanceBooked(receipt, false);
    }

    @Test
    void onlyTheCustomerGetsTheInvoice() {
        Receipt receipt = receipt(null);
        when(bookings.findReceipt(7L)).thenReturn(receipt);
        service.email(news(WORKER, Type.WORK_COMPLETED));
        verifyNoMoreInteractions(emails);
        service.email(news(CUSTOMER, Type.WORK_COMPLETED));
        verify(emails).sendInvoice(receipt);
    }

    @Test
    void invoiceShowsPriceAndAdvanceInBangla() {
        Map<String, String> rows = ResendEmailService.invoiceRows(receipt("500.00"));
        assertEquals("৳১,২০০", rows.get("কাজের দাম"));
        assertEquals("৳৫০০", rows.get("অ্যাপে দেওয়া অগ্রিম"));
        assertEquals("৳২৫০", rows.get("বাড়তি ৩০ মিনিট"));
        // 1200 + 250 - 500
        assertEquals("৳৯৫০", rows.get("কর্মীকে দিতে হবে"));
        assertEquals("২৪ ডিসেম্বর ২০২৬, ২:৩০ PM", rows.get("কাজ শুরু"));
        assertEquals(false, ResendEmailService.invoiceRows(receipt(null)).containsKey("অ্যাপে দেওয়া অগ্রিম"));
    }

    private static Saved news(Long userId, Type type) {
        return new Saved(userId, new Notification(3L, type, "Area", null, 7L, false, OffsetDateTime.now()));
    }

    private static Receipt receipt(String advance) {
        OffsetDateTime start = OffsetDateTime.parse("2026-12-24T08:30:00Z");
        BigDecimal price = new BigDecimal("1200.00");
        BigDecimal paid = advance == null ? null : new BigDecimal(advance);
        return new Receipt(7L, "Mason", "Area", price, paid, start, start.plusHours(4), null, start.plusHours(3),
                Bill.of(price, 30, new BigDecimal("250"), paid), CUSTOMER, "Customer", "c@test.invalid", "Worker", "w@test.invalid", List.of());
    }
}
