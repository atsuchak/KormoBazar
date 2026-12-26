package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.BookingRow;
import com.kormobazar.dto.AdminDtos.BookingType;
import com.kormobazar.dto.AdminDtos.PaymentDetails;
import com.kormobazar.dto.AdminDtos.PaymentTotals;
import com.kormobazar.dto.AdminDtos.PayoutRow;
import com.kormobazar.dto.AdminDtos.RentalDetails;
import com.kormobazar.dto.AdminDtos.WorkDetails;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CreateJobRequest;
import com.kormobazar.dto.CreateWorkRequest;
import com.kormobazar.dto.MachineDtos.Condition;
import com.kormobazar.dto.MachineDtos.RentRequest;
import com.kormobazar.dto.MachineDtos.RentUnit;
import com.kormobazar.dto.MachineDtos.SaveMachine;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.dto.PresenceRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.UpdateWorkerRequest;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.service.PaymentService.Result;
import com.kormobazar.service.SslCommerzClient.Verified;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Bookings and payments in the admin panel against the real database. Every test is rolled back. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminBookingPaymentTest {

    // Far from Bangladesh, so real workers in a shared database never match.
    private static final double LAT = -45.0;
    private static final double LNG = -140.0;
    /** A day without real payments. */
    private static final LocalDate DAY = LocalDate.of(2001, 2, 3);
    private static final byte[] PHOTO = {1, 2, 3};
    private static final CancelRequest CUSTOMER_WHY = new CancelRequest(CancelRequest.Reason.CHANGED_PLAN, null);
    private static final CancelRequest WORKER_WHY = new CancelRequest(CancelRequest.Reason.TOO_FAR, null);

    @Autowired
    private MockMvc mvc;
    @Autowired
    private AdminBookingService bookings;
    @Autowired
    private AdminPaymentService payments;
    @Autowired
    private AdminService adminService;
    @Autowired
    private AccountService accountService;
    @Autowired
    private PaymentService paymentService;
    @Autowired
    private WorkRequestService workRequestService;
    @Autowired
    private WorkerService workerService;
    @Autowired
    private JobPostService jobPostService;
    @Autowired
    private MachineService machineService;
    @Autowired
    private NotificationService notificationService;
    @Autowired
    private TokenService tokenService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private JdbcTemplate jdbc;
    @MockitoSpyBean
    private AuditRepository auditRepository;
    @MockitoBean
    private SslCommerzClient gateway;
    // Tests must never send a real email.
    @MockitoBean
    private ResendEmailService emailService;

    private Long mason;
    private Long admin;
    private Long customer;

    @BeforeEach
    void setUp() {
        mason = jdbc.queryForObject("SELECT id FROM categories WHERE name = 'Mason' AND domain = 'LABOR'", Long.class);
        admin = user(UserRole.ADMIN);
        customer = user(UserRole.CUSTOMER);
        when(gateway.openSession(any(), any(), any(), any(), any(), any())).thenReturn("https://pay");
    }

    @Test
    void onlyAdminsReachBookingsPaymentsAndRentalPhotos() throws Exception {
        Long owner = worker();
        Long work = booking(owner);
        Long job = job();
        Long rental = rental(owner);
        UUID photo = photo(rental);
        Long payment = pay(work, "5", "BDT", false);
        List<String> reads = List.of("/work", "/work/" + work, "/jobs", "/jobs/" + job, "/rentals", "/rentals/" + rental,
                "/rentals/" + rental + "/photos/" + photo, "/payments", "/payments/" + payment, "/payments/totals",
                "/payouts", "/categories", "/counts");

        // The renter and the owner may see the photos in the app, but not here.
        for (Long caller : new Long[] {null, customer, owner}) {
            int expected = caller == null ? 401 : 403;
            for (String path : reads) {
                mvc.perform(as(caller, get("/api/admin" + path))).andExpect(status().is(expected));
            }
            for (String action : List.of("refund", "close")) {
                mvc.perform(as(caller, decide(payment, action, "No"))).andExpect(status().is(expected));
            }
        }
        for (String path : reads) {
            mvc.perform(as(admin, get("/api/admin" + path))).andExpect(status().isOk());
        }
        mvc.perform(as(admin, get("/api/admin/rentals/" + rental + "/photos/" + photo))).andExpect(content().bytes(PHOTO));
        assertStatus(HttpStatus.NOT_FOUND, () -> bookings.getRentalPhoto(rental(owner), photo));
        for (String path : List.of("/work/-1", "/jobs/-1", "/rentals/-1", "/payments/-1")) {
            mvc.perform(as(admin, get("/api/admin" + path))).andExpect(status().isNotFound());
        }
        mvc.perform(as(admin, decide(payment, "refund", " "))).andExpect(status().isBadRequest());
        mvc.perform(as(admin, decide(payment, "refund", "Paid too little"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.payment.status").value("REFUNDED"));
        mvc.perform(as(admin, decide(payment, "close", "Changed my mind"))).andExpect(status().isConflict());
    }

    @Test
    void refundSendsBackWhatArrivedAndIsDecidedOnce() {
        Long worker = worker();
        Long work = booking(worker);
        int open = payments.getCounts().paymentsToReview();
        Long id = pay(work, "300.50", "BDT", false);
        assertEquals(open + 1, payments.getCounts().paymentsToReview());
        PaymentDetails before = payments.getPayment(id);
        assertMoney("500", before.payment().amount());
        assertMoney("300.50", before.payment().gatewayAmount());
        assertTrue(before.refundable());

        PaymentDetails after = payments.refund(admin, id, " Paid too little ");
        assertEquals("REFUNDED", after.payment().status());
        assertEquals(1, after.payouts().size());
        assertMoney("300.50", after.payouts().getFirst().amount());
        assertTrue(after.payouts().getFirst().refund());
        assertEquals(Type.PAYOUT_WAITING, latest(customer));
        assertStatus(HttpStatus.CONFLICT, () -> payments.refund(admin, id, "Again"));
        assertStatus(HttpStatus.CONFLICT, () -> payments.close(admin, id, "Again"));
        // The gateway reports the same payment again.
        assertEquals(Result.REFUNDED, repeat(id));
        assertEquals(1, payments.getPayment(id).payouts().size());
        assertEquals("AWAITING_PAYMENT", bookings.getWork(work).booking().status());

        var log = adminService.getAudit("", null, AuditRepository.PAYMENT, id, null, null, 0).items();
        assertEquals(1, log.size());
        assertEquals(AuditAction.REFUND_PAYMENT, log.getFirst().action());
        assertEquals("Paid too little", log.getFirst().reason());
        assertTrue(log.getFirst().newValues().contains("300.50"));
    }

    @Test
    void closedPaymentNeverConfirmsTheBooking() {
        Long work = booking(worker());
        Long id = pay(work, "500", "BDT", true);
        assertTrue(payments.getPayment(id).gatewayRisky());
        assertStatus(HttpStatus.LOCKED, () -> accountServiceDelete(work));

        assertEquals("CLOSED", payments.close(admin, id, "Card was stolen").payment().status());
        assertEquals(Type.PAYMENT_CLOSED, latest(customer));
        assertEquals(0, payments.getPayment(id).payouts().size());
        assertEquals(Result.FAILED, repeat(id));
        paymentService.fail(jdbc.queryForObject("SELECT tran_id FROM advance_payments WHERE id = ?", String.class, id));
        assertEquals("CLOSED", payments.getPayment(id).payment().status());
        assertStatus(HttpStatus.CONFLICT, () -> payments.close(admin, id, "Again"));
        assertStatus(HttpStatus.CONFLICT, () -> payments.refund(admin, id, "Again"));
        assertEquals(1, adminService.getAudit("", AuditAction.CLOSE_PAYMENT, AuditRepository.PAYMENT, id, null, null, 0).total());
    }

    @Test
    void unknownOrForeignAmountIsNotRefunded() {
        Long work = booking(worker());
        Long dollars = pay(work, "500", "USD", false);
        Long old = pay(work, "5", "BDT", false);
        jdbc.update("UPDATE advance_payments SET gateway_amount = NULL, gateway_currency = NULL, gateway_risky = NULL WHERE id = ?", old);
        for (Long id : List.of(dollars, old)) {
            assertFalse(payments.getPayment(id).refundable());
            assertStatus(HttpStatus.UNPROCESSABLE_CONTENT, () -> payments.refund(admin, id, "Send it back"));
            assertEquals("NEEDS_REVIEW", payments.getPayment(id).payment().status());
        }
        assertNull(payments.getPayment(old).gatewayRisky());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void decisionFailsWhenItCannotBeLogged() {
        Long worker = worker();
        Long work = null;
        try {
            work = booking(worker);
            Long id = pay(work, "5", "BDT", false);
            doThrow(new IllegalStateException("log is down"))
                    .when(auditRepository).save(any(), any(), any(), any(), any(), any(), any());
            // Spring wraps what a repository throws.
            assertThrows(DataAccessException.class, () -> payments.refund(admin, id, "Too little"));
            assertThrows(DataAccessException.class, () -> payments.close(admin, id, "Too little"));
            assertEquals("NEEDS_REVIEW", payments.getPayment(id).payment().status());
            assertEquals(0, payments.getPayment(id).payouts().size());
            assertEquals(Type.PAYMENT_REVIEW, latest(customer));
        } finally {
            jdbc.update("DELETE FROM advance_payments WHERE payer_id = ?", customer);
            jdbc.update("DELETE FROM work_requests WHERE customer_id = ?", customer);
            jdbc.update("DELETE FROM users WHERE id IN (?, ?, ?)", admin, customer, worker);
        }
    }

    @Test
    void totalsFollowTheMoneyOfThePeriod() {
        PaymentTotals none = payments.getTotals(DAY, DAY);
        assertMoney("0", none.received());

        Long worker = worker();
        // The customer cancels: 200 back, 200 to the worker, 100 stay.
        Long split = booking(worker);
        Long splitPayment = pay(split, "500", "BDT", false);
        workRequestService.cancel(customer, split, CUSTOMER_WHY);
        // The worker cancels: all of it goes back.
        Long returned = booking(worker);
        Long returnedPayment = pay(returned, "500", "BDT", false);
        workRequestService.cancelByWorker(worker, returned, WORKER_WHY);
        // Still ahead, and one in review that is sent back later with its odd amount.
        Long ahead = booking(worker);
        Long review = pay(ahead, "33.33", "BDT", false);
        Long heldPayment = pay(ahead, "500", "BDT", false);
        assertEquals("CONFIRMED", bookings.getWork(ahead).booking().status());
        Long closed = pay(ahead, "1.10", "BDT", false);
        payments.close(admin, closed, "Not valid");
        for (Long id : List.of(splitPayment, returnedPayment, review, heldPayment, closed)) {
            // The last second of the day in Bangladesh.
            jdbc.update("UPDATE advance_payments SET paid_at = '2001-02-03 23:59:59+06' WHERE id = ?", id);
        }
        assertTotals("1500", "700", "200", "500", "100", payments.getTotals(DAY, DAY));
        payments.refund(admin, review, "Too little");
        assertTotals("1533.33", "733.33", "200", "500", "100", payments.getTotals(DAY, DAY));
        assertMoney("0", payments.getTotals(DAY.plusDays(1), DAY.plusDays(1)).received());
        assertMoney("0", payments.getTotals(DAY.minusDays(1), DAY.minusDays(1)).received());

        assertEquals(5, payments.getPayments("", null, DAY, DAY, "amount", true, 0).total());
        assertEquals(1, payments.getPayments("", "CLOSED", DAY, DAY, "date", true, 0).total());
        assertEquals(3, payments.getPayments(ahead.toString(), null, DAY, DAY, "id; DROP TABLE users", true, 0).total());
    }

    @Test
    void payoutsWaitForABkashNumberAndHideIt() {
        Long worker = worker();
        jdbc.update("UPDATE users SET bkash_number = '01712345678' WHERE id = ?", worker);
        Long work = booking(worker);
        pay(work, "500", "BDT", false);
        workRequestService.cancel(customer, work, CUSTOMER_WHY);
        PayoutRow waiting = onlyPayout(work, "WAITING_FOR_BKASH");
        assertEquals(customer, waiting.user().id());
        assertTrue(waiting.refund());
        assertNull(waiting.bkashNumber());
        PayoutRow recorded = onlyPayout(work, "RECORDED");
        assertEquals(worker, recorded.user().id());
        assertEquals("01******678", recorded.bkashNumber());
        assertEquals(2, bookings.getWork(work).payouts().size());
    }

    @Test
    void workShowsItsTimelineAskedWorkersAndReplacement() {
        Long worker = worker();
        workerService.setPresence(worker, new PresenceRequest(true, LAT, LNG));
        Long id = workRequestService.create(customer, work(null, OffsetDateTime.now().plusSeconds(5))).id();
        workRequestService.runMatching();
        workRequestService.accept(worker, workerService.getHome(worker).request().id());
        workRequestService.confirm(customer, id);
        workRequestService.cancelByWorker(worker, id, new CancelRequest(CancelRequest.Reason.OTHER, "Bike is broken"));

        WorkDetails details = bookings.getWork(id);
        assertEquals("CANCELLED", details.booking().status());
        assertEquals("House 1", details.address());
        assertEquals(worker, details.booking().provider().id());
        assertEquals(1, details.askedWorkers().size());
        assertEquals("ACCEPTED", details.askedWorkers().getFirst().status());
        var last = details.timeline().getLast();
        assertEquals("CONFIRMED", last.fromStatus());
        assertEquals(worker, last.actor().id());
        assertEquals("Bike is broken", last.cancelNote());
        assertEquals(id, bookings.getWork(details.replacedById()).replacesId());
        assertNull(details.bill());

        LocalDate today = LocalDate.now(ZoneId.of("Asia/Dhaka"));
        assertEquals(List.of(id), find(id.toString(), null, null, today, today));
        assertEquals(List.of(), find(id.toString(), "CONFIRMED", null, null, null));
        assertEquals(List.of(), find(id.toString(), null, "DIRECT", null, null));
        assertEquals(List.of(), find(id.toString(), null, null, null, today.minusDays(1)));
        assertEquals(List.of(), find("%_%", null, null, null, null));
        assertEquals(List.of(id), find(details.booking().provider().name(), null, "LIVE", null, null));
    }

    @Test
    void jobPostShowsApplicantsAndBookings() {
        Long id = job();
        Long worker = worker();
        Long other = worker();
        workerService.apply(worker, id);
        workerService.apply(other, id);
        Long application = jobPostService.getJob(customer, id).applicants().stream()
                .filter(applicant -> applicant.workerId().equals(worker)).findFirst().orElseThrow().applicationId();
        jobPostService.accept(customer, id, application);
        var details = bookings.getJob(id);
        assertEquals(List.of(worker, other), details.applicants().stream().map(row -> row.worker().id()).toList());
        assertEquals("ACCEPTED", details.applicants().getFirst().status());
        assertEquals(List.of(worker), details.bookings().stream().map(row -> row.provider().id()).toList());
        assertEquals(id, bookings.getWork(details.bookings().getFirst().id()).jobPostId());
    }

    @Test
    void rentalShowsLateReturnTimelineAndPhotos() {
        Long owner = worker();
        Long id = rental(owner);
        machineService.accept(owner, id);
        UUID photo = photo(id);
        // In use and one started day too late.
        jdbc.update("UPDATE machine_rentals SET status = 'IN_USE', start_at = NOW() - INTERVAL '26 hours', end_at = NOW() - INTERVAL '2 hours' WHERE id = ?", id);
        RentalDetails details = bookings.getRental(id);
        assertEquals(customer, details.booking().customer().id());
        assertEquals(owner, details.booking().provider().id());
        assertEquals("House 7, Road 2, Testpur, Farcity", details.address());
        assertEquals(1, details.rental().lateUnits());
        assertMoney("500", details.rental().lateFee());
        assertMoney("100", details.rental().lateFine());
        assertEquals(List.of(photo), details.rental().handoverPhotos());
        assertArrayEquals(PHOTO, bookings.getRentalPhoto(id, photo));
        assertEquals(Arrays.asList(null, "REQUESTED"), details.timeline().stream().map(row -> row.fromStatus()).toList());
    }

    /** The booking itself ends first, so only the payment is left as a reason. */
    private void accountServiceDelete(Long work) {
        jdbc.update("UPDATE work_requests SET status = 'EXPIRED' WHERE id = ?", work);
        accountService.delete(customer);
    }

    private List<Long> find(String query, String status, String kind, LocalDate from, LocalDate to) {
        return bookings.getBookings(BookingType.WORK, query, status, kind, mason, from, to, "start", true, 0)
                .items().stream().map(BookingRow::id).toList();
    }

    private PayoutRow onlyPayout(Long work, String status) {
        var page = payments.getPayouts(work.toString(), status, null, null, "date", false, 0);
        assertEquals(1, page.total());
        return page.items().getFirst();
    }

    private static void assertTotals(
            String received, String refunded, String toWorkers, String held, String kept, PaymentTotals totals) {
        assertMoney(received, totals.received());
        assertMoney(refunded, totals.refunded());
        assertMoney(toWorkers, totals.paidToWorkers());
        assertMoney(held, totals.held());
        assertMoney(kept, totals.kept());
    }

    private static void assertMoney(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual), "expected " + expected + " but was " + actual);
    }

    private static void assertStatus(HttpStatus expected, Executable action) {
        assertEquals(expected, assertThrows(ApiException.class, action).getStatus());
    }

    private Type latest(Long userId) {
        return notificationService.getLatest(userId).items().getFirst().type();
    }

    private MockHttpServletRequestBuilder as(Long userId, MockHttpServletRequestBuilder request) {
        return userId == null ? request : request.header("Authorization", "Bearer " + tokenService.createAccessToken(userId));
    }

    private static MockHttpServletRequestBuilder decide(Long payment, String action, String reason) {
        return post("/api/admin/payments/" + payment + "/" + action)
                .contentType(MediaType.APPLICATION_JSON).content("{\"reason\": \"" + reason + "\"}");
    }

    /** Returns the payment after the gateway has answered. */
    private Long pay(Long work, String amount, String currency, boolean risky) {
        String tranId = "KB" + UUID.randomUUID().toString().substring(0, 20);
        Long id = jdbc.queryForObject("""
                INSERT INTO advance_payments (request_id, payer_id, tran_id, amount) VALUES (?, ?, ?, 500) RETURNING id
                """, Long.class, work, customer, tranId);
        when(gateway.verify(tranId)).thenReturn(Optional.of(
                new Verified(tranId, tranId, new BigDecimal(amount), currency, "bank", "VISA", risky)));
        paymentService.complete(tranId, tranId);
        return id;
    }

    private Result repeat(Long payment) {
        String tranId = jdbc.queryForObject("SELECT tran_id FROM advance_payments WHERE id = ?", String.class, payment);
        return paymentService.complete(tranId, tranId);
    }

    /** For tomorrow at the price of the worker, so it waits for the advance. */
    private Long booking(Long worker) {
        Long id = workRequestService.create(customer, work(worker, OffsetDateTime.now().plusDays(1).plusMinutes(1))).id();
        assertEquals("AWAITING_PAYMENT", bookings.getWork(id).booking().status());
        return id;
    }

    private CreateWorkRequest work(Long worker, OffsetDateTime start) {
        return new CreateWorkRequest(worker, null, mason, null, new BigDecimal("800"), "Testpur", "House 1",
                LAT, LNG, start, start.plusHours(4));
    }

    private Long job() {
        OffsetDateTime start = OffsetDateTime.now().plusSeconds(5);
        return jobPostService.create(customer, new CreateJobRequest(mason, "Build a wall", null, 1, new BigDecimal("800"),
                "Testpur", "House 1", LAT, LNG, start, start.plusHours(4))).id();
    }

    private Long rental(Long owner) {
        Long tools = jdbc.queryForObject("SELECT id FROM categories WHERE name = 'Tools' AND domain = 'MACHINERY'", Long.class);
        Long machine = machineService.create(owner, new SaveMachine(tools, "Admin test drill", Condition.GOOD, RentUnit.DAILY,
                new BigDecimal("500"), null, null, "House 7, Road 2, Testpur, Farcity", LAT, LNG,
                List.of("data:image/jpeg;base64,/9j/2Q=="))).id();
        return machineService.rent(customer, machine,
                new RentRequest(OffsetDateTime.now().plusDays(2), 1, false, new BigDecimal("500"), null)).id();
    }

    private UUID photo(Long rental) {
        return jdbc.queryForObject("""
                INSERT INTO machine_rental_photos (rental_id, stage, position, data) VALUES (?, 'HANDOVER', 0, ?) RETURNING id
                """, UUID.class, rental, PHOTO);
    }

    private Long worker() {
        Long id = user(UserRole.WORKER);
        workerService.updateAccount(id, new UpdateWorkerRequest(
                new UpdateProfileRequest("Worker " + UUID.randomUUID(), "0" + (long) (Math.random() * 1e12), null, null),
                Set.of(mason), new BigDecimal("800"), 2, 10));
        userRepository.flush();
        return id;
    }

    private Long user(UserRole role) {
        String unique = UUID.randomUUID().toString();
        User user = new User();
        user.setFullName("Test User");
        user.setUsername(unique);
        user.setEmail(unique + "@test.invalid");
        user.setPasswordHash("x");
        user.setRole(role);
        user.setPhone("test-" + unique.substring(0, 8));
        Long id = userRepository.saveAndFlush(user).getId();
        jdbc.update("UPDATE users SET location = ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography WHERE id = ?", LNG, LAT, id);
        return id;
    }
}
