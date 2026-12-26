package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.dto.AdminDtos.OverdueRental;
import com.kormobazar.dto.AdminDtos.PaymentTotals;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CancelRequest.Reason;
import com.kormobazar.dto.CaseDtos.DecideAppeal;
import com.kormobazar.dto.CaseDtos.DecideDamage;
import com.kormobazar.dto.CaseDtos.OwnerAppealDetails;
import com.kormobazar.dto.MachineDtos.Condition;
import com.kormobazar.dto.MachineDtos.MyMachines;
import com.kormobazar.dto.MachineDtos.RentRequest;
import com.kormobazar.dto.MachineDtos.RentUnit;
import com.kormobazar.dto.MachineDtos.Rental;
import com.kormobazar.dto.MachineDtos.SaveMachine;
import com.kormobazar.dto.NotificationResponses.Notification;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.service.PaymentService.Result;
import com.kormobazar.service.SslCommerzClient.Verified;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

/** The deposit of a rental, damage claims and appeals of blocked owners on the real database. Everything is rolled back. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class RentalMoneyTest {

    /** Nobody else is here. */
    private static final double LAT = -47.0;
    private static final double LNG = -140.0;
    private static final ZoneId BANGLADESH = ZoneId.of("Asia/Dhaka");
    /** A day without real payments. */
    private static final LocalDate DAY = LocalDate.of(2001, 3, 4);
    private static final String PHOTO = "data:image/jpeg;base64,/9j/2Q==";
    private static final List<String> CAMERA = List.of(PHOTO, PHOTO, PHOTO, PHOTO);
    private static final CancelRequest OWNER_WHY = new CancelRequest(Reason.MACHINE_BROKEN, null);
    private static final CancelRequest RENTER_WHY = new CancelRequest(Reason.RENT_NOT_NEEDED, null);

    @Autowired
    private MockMvc mvc;
    @Autowired
    private MachineService machineService;
    @Autowired
    private DamageService damageService;
    @Autowired
    private OwnerAppealService ownerAppealService;
    @Autowired
    private PaymentService paymentService;
    @Autowired
    private AdminPaymentService adminPayments;
    @Autowired
    private AdminBookingService adminBookings;
    @Autowired
    private AccountService accountService;
    @Autowired
    private ChatService chatService;
    @Autowired
    private NotificationService notificationService;
    @Autowired
    private TokenService tokenService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private DataSource dataSource;
    @MockitoBean
    private SslCommerzClient gateway;
    // Tests must never send a real email.
    @MockitoBean
    private ResendEmailService emailService;

    private Long admin;
    private Long owner;
    private Long renter;
    private Long machine;

    @BeforeEach
    void setUp() {
        admin = user(UserRole.ADMIN);
        owner = user(UserRole.WORKER);
        renter = user(UserRole.CUSTOMER);
        machine = machine();
        when(gateway.openSession(any(), any(), any(), any(), any(), any())).thenReturn("https://pay");
    }

    // Deposit

    @Test
    void normalReturnGivesTheDepositToTheOwner() {
        Long id = returned(2, "2000");
        machineService.answerReturn(owner, id, true);
        assertShares(id, 500, 0, 0, 1500);
    }

    @Test
    void lateReturnFollowsTheExampleOfTheSrs() {
        Long id = inUse(2, "2000");
        lateByOneDay(id);
        machineService.giveBack(renter, id, CAMERA);
        machineService.answerReturn(owner, id, true);
        assertShares(id, 400, 0, 100, 2600);
    }

    @Test
    void cheapRentGivesTheRestBackToTheRenter() {
        Long id = returned(1, "300");
        machineService.answerReturn(owner, id, true);
        assertShares(id, 300, 200, 0, 0);
    }

    @Test
    void timerCompletesTheReturnAndPaysOnce() {
        Long id = returned(1, "1000");
        answerTimeIsOver(id);
        machineService.followClock();
        machineService.followClock();
        assertEquals("COMPLETED", view(id).status());
        assertShares(id, 500, 0, 0, 500);
    }

    @Test
    void renterWhoCancelsOrDoesNotComeLosesAPart() {
        Long cancelled = paid(1, 1, "1000");
        assertMoney(200, view(cancelled).cancelRefund());
        machineService.cancel(renter, cancelled, RENTER_WHY);
        assertShares(cancelled, 200, 200, 100, 0);

        Long missed = paid(0, 1, "1000");
        firstDayIsOver(missed);
        machineService.reportNoShow(owner, missed);
        assertShares(missed, 200, 200, 100, 0);
    }

    @Test
    void renterGetsAllBackWhenItIsNotTheirFault() {
        Long cancelled = paid(1, 1, "1000");
        machineService.cancel(owner, cancelled, OWNER_WHY);
        assertShares(cancelled, 0, 500, 0, 0);

        Long missed = paid(0, 1, "1000");
        firstDayIsOver(missed);
        machineService.reportNoShow(renter, missed);
        assertShares(missed, 0, 500, 0, 0);

        Long forgotten = paid(0, 1, "1000");
        jdbc.update("UPDATE machine_rentals SET start_at = NOW() - INTERVAL '3 days', end_at = NOW() - INTERVAL '2 days' WHERE id = ?", forgotten);
        machineService.followClock();
        assertEquals("CANCELLED", view(forgotten).status());
        assertShares(forgotten, 0, 500, 0, 0);
    }

    @Test
    void unpaidRentalExpiresAndALatePaymentGoesBack() {
        Long id = accepted(1, 1, "1000");
        String tranId = startPayment(id);
        // Nobody else gets the machine while the renter has time to pay, and nothing private is shown.
        Long other = user(UserRole.CUSTOMER);
        assertStatus(HttpStatus.CONFLICT, () -> ask(other, 1, 1, "1000"));
        assertNull(view(id).otherPhone());
        assertNull(view(id).place());
        assertStatus(HttpStatus.NOT_FOUND, () -> chatService.send(renter, -id, "Hello"));
        assertStatus(HttpStatus.GONE, () -> machineService.cancel(owner, id, OWNER_WHY));

        jdbc.update("UPDATE machine_rentals SET pay_by = NOW() - INTERVAL '1 minute' WHERE id = ?", id);
        machineService.followClock();
        assertEquals("EXPIRED", view(id).status());
        assertEquals(Type.RENT_UNPAID, latest(renter).type());
        assertEquals(Type.RENT_UNPAID, latest(owner).type());
        assertEquals("REQUESTED", ask(other, 1, 1, "1000").status());

        assertEquals(Result.REFUNDED, arrives(tranId, "500", false));
        assertEquals(Result.REFUNDED, paymentService.complete(tranId, tranId));
        assertEquals("EXPIRED", view(id).status());
        assertPaidOut(500, id, renter);
        assertPaidOut(0, id, owner);
    }

    @Test
    void secondPaymentGoesBackAndARepeatedCallbackChangesNothing() {
        Long id = accepted(1, 1, "1000");
        String first = startPayment(id);
        String second = startPayment(id);
        assertEquals(Result.SUCCESS, arrives(first, "500", false));
        assertEquals("CONFIRMED", view(id).status());
        assertEquals(Result.SUCCESS, paymentService.complete(first, first));
        assertPaidOut(0, id, renter);
        assertEquals(Result.REFUNDED, arrives(second, "500", false));
        assertEquals(Result.REFUNDED, paymentService.complete(second, second));
        assertPaidOut(500, id, renter);

        // The first one is still held and shared out as usual.
        machineService.cancel(owner, id, OWNER_WHY);
        assertPaidOut(1000, id, renter);
        assertPaidOut(0, id, owner);
    }

    @Test
    void adminRefundsOrClosesADoubtfulDeposit() {
        Long id = accepted(1, 1, "1000");
        String risky = startPayment(id);
        assertEquals(Result.REVIEW, arrives(risky, "500", true));
        assertEquals("AWAITING_PAYMENT", view(id).status());
        assertEquals(Type.PAYMENT_REVIEW, latest(renter).type());
        assertEquals(-id, latest(renter).linkId());
        adminPayments.refund(admin, payment(risky), "Risky card");
        assertStatus(HttpStatus.CONFLICT, () -> adminPayments.refund(admin, payment(risky), "Again"));
        assertPaidOut(500, id, renter);

        String wrong = startPayment(id);
        assertEquals(Result.REVIEW, arrives(wrong, "5", false));
        adminPayments.close(admin, payment(wrong), "Not valid");
        assertEquals("AWAITING_PAYMENT", view(id).status());
        assertPaidOut(500, id, renter);
    }

    @Test
    void accountWithAHeldDepositStays() {
        Long id = paid(1, 1, "1000");
        assertStatus(HttpStatus.CONFLICT, () -> accountService.delete(owner));
        assertStatus(HttpStatus.CONFLICT, () -> accountService.delete(renter));
        jdbc.update("UPDATE users SET bkash_number = '01700000000' WHERE id IN (?, ?)", owner, renter);
        machineService.cancel(renter, id, RENTER_WHY);
        accountService.delete(renter);
        accountService.delete(owner);
        // The payment has to stay for the books.
        assertEquals(1, count("advance_payments WHERE rental_id = ?", id));
        assertEquals(2, count("payouts o JOIN advance_payments a ON a.id = o.payment_id WHERE a.rental_id = ?", id));
    }

    @Test
    void totalsAddUpWithWorkAndRentals() {
        Long late = inUse(2, "2000");
        lateByOneDay(late);
        machineService.giveBack(renter, late, CAMERA);
        machineService.answerReturn(owner, late, true);
        Long cancelled = paid(1, 1, "1000");
        machineService.cancel(renter, cancelled, RENTER_WHY);
        Long held = paid(3, 1, "1000");
        Long disputed = damaged(1, "1000", 100);
        jdbc.update("UPDATE advance_payments SET paid_at = '2001-03-04 12:00+06' WHERE rental_id IN (?, ?, ?, ?)",
                late, cancelled, held, disputed);
        Long mason = jdbc.queryForObject("SELECT id FROM categories WHERE name = 'Mason' AND domain = 'LABOR'", Long.class);
        Long work = jdbc.queryForObject("""
                INSERT INTO work_requests (customer_id, category_id, kind, status, offer_amount, job_area, job_address, job_location,
                                           start_at, end_at, search_expires_at)
                VALUES (?, ?, 'DIRECT', 'CONFIRMED', 800, 'Testpur', 'House 1', ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
                        NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', NOW()) RETURNING id
                """, Long.class, renter, mason, LNG, LAT);
        jdbc.update("""
                INSERT INTO advance_payments (request_id, payer_id, tran_id, amount, status, paid_at)
                VALUES (?, ?, ?, 500, 'PAID', '2001-03-04 12:00+06')
                """, work, renter, "test-" + UUID.randomUUID().toString().substring(0, 20));

        PaymentTotals totals = adminPayments.getTotals(DAY, DAY);
        assertMoney(2500, totals.received());
        assertMoney(200, totals.refunded());
        assertMoney(600, totals.paidToWorkers());
        assertMoney(1500, totals.held());
        assertMoney(200, totals.kept());
    }

    @Test
    void onlyTheRenterCanPayTheDeposit() throws Exception {
        Long id = accepted(1, 1, "1000");
        String path = "/api/rentals/" + id + "/pay";
        mvc.perform(post(path)).andExpect(status().isUnauthorized());
        mvc.perform(as(owner, post(path))).andExpect(status().isForbidden());
        mvc.perform(as(user(UserRole.CUSTOMER), post(path))).andExpect(status().isConflict());
        mvc.perform(as(renter, post(path))).andExpect(status().isOk()).andExpect(jsonPath("$.url").value("https://pay"));
    }

    // Damage

    @Test
    void approvedDamageIsAddedToTheRent() {
        Long id = damaged(2, "2000", 800);
        decide(id, "800");
        assertShares(id, 500, 0, 0, 2300);
        assertEquals("APPROVED", view(id).damage().status());
        assertEquals("COMPLETED", view(id).status());
        assertEquals(1, count("admin_audit_log WHERE action = 'DECIDE_DAMAGE' AND target_id = ?", claim(id)));
        for (Long side : List.of(owner, renter)) {
            assertEquals(1, count("notifications WHERE type = 'RENT_DAMAGE_DECIDED' AND user_id = ?", side));
        }
        // Both sides can still rate each other.
        assertTrue(machineService.rate(renter, id, 4).rated());
    }

    @Test
    void loweredDamageUsesUpTheDepositOfACheapRent() {
        Long id = damaged(1, "300", 400);
        decide(id, "150");
        assertShares(id, 450, 50, 0, 0);
        assertMoney(400, view(id).damage().claimed());
        assertMoney(150, view(id).damage().approved());
    }

    @Test
    void rejectedDamageSettlesLikeANormalReturn() {
        Long id = damaged(1, "300", 400);
        decide(id, null);
        assertEquals("REJECTED", view(id).damage().status());
        assertShares(id, 300, 200, 0, 0);
    }

    @Test
    void lateReturnWithDamageStillPaysTheFine() {
        Long id = inUse(2, "2000");
        lateByOneDay(id);
        machineService.giveBack(renter, id, CAMERA);
        damageService.report(owner, id, "Broken", taka(800));
        assertEquals(1, view(id).lateUnits());
        decide(id, "800");
        assertShares(id, 400, 0, 100, 3400);
    }

    @Test
    void openClaimHoldsEverything() {
        Long id = returned(1, "1000");
        assertStatus(HttpStatus.GONE, () -> damageService.report(renter, id, "Mine", taka(10)));
        assertStatus(HttpStatus.GONE, () -> damageService.report(user(UserRole.CUSTOMER), id, "Mine", taka(10)));
        assertEquals("DISPUTED", damageService.report(owner, id, "The handle is broken", taka(400)).status());
        assertEquals(Type.RENT_DAMAGE_REPORTED, latest(renter).type());
        assertStatus(HttpStatus.GONE, () -> damageService.report(owner, id, "Again", taka(10)));

        assertStatus(HttpStatus.GONE, () -> machineService.answerReturn(owner, id, true));
        assertStatus(HttpStatus.GONE, () -> machineService.answerReturn(owner, id, false));
        assertStatus(HttpStatus.GONE, () -> machineService.giveBack(renter, id, CAMERA));
        assertStatus(HttpStatus.GONE, () -> machineService.cancel(renter, id, RENTER_WHY));
        assertStatus(HttpStatus.GONE, () -> machineService.reportNoShow(owner, id));
        assertStatus(HttpStatus.CONFLICT, () -> accountService.delete(owner));
        assertStatus(HttpStatus.CONFLICT, () -> accountService.delete(renter));
        jdbc.update("""
                UPDATE machine_rentals SET start_at = NOW() - INTERVAL '9 days', end_at = NOW() - INTERVAL '8 days',
                       return_submitted_at = NOW() - INTERVAL '8 days' WHERE id = ?
                """, id);
        machineService.followClock();
        assertEquals("DISPUTED", view(id).status());
        assertPaidOut(0, id, owner);
        assertPaidOut(0, id, renter);
        // The machine is back, so others can rent it.
        assertEquals("REQUESTED", ask(user(UserRole.CUSTOMER), 0, 1, "1000").status());

        // The renter reads the claim and answers once, the owner does not see that answer.
        assertNotNull(view(id).otherPhone());
        chatService.send(renter, -id, "It was broken before");
        assertEquals("The handle is broken", view(id).damage().text());
        assertTrue(view(id).damage().canAnswer());
        assertStatus(HttpStatus.GONE, () -> damageService.answer(owner, id, "Me too"));
        assertFalse(damageService.answer(renter, id, "It was like that").damage().canAnswer());
        assertStatus(HttpStatus.GONE, () -> damageService.answer(renter, id, "One more thing"));
        assertEquals("It was like that", damageService.getClaim(claim(id)).renterStatement());
    }

    @Test
    void damageIsDecidedOnceAndNeverAboveTheClaim() {
        Long id = damaged(1, "1000", 400);
        assertStatus(HttpStatus.BAD_REQUEST, () -> decide(id, "401"));
        assertEquals("DISPUTED", view(id).status());
        decide(id, "400");
        assertStatus(HttpStatus.CONFLICT, () -> decide(id, null));
        assertStatus(HttpStatus.GONE, () -> damageService.answer(renter, id, "Too late"));
        assertShares(id, 500, 0, 0, 900);
        assertEquals(1, count("admin_audit_log WHERE action = 'DECIDE_DAMAGE' AND target_id = ?", claim(id)));
    }

    @Test
    void statementsGoWithTheAccount() {
        Long id = damaged(1, "1000", 400);
        damageService.answer(renter, id, "It was like that");
        jdbc.update("UPDATE users SET bkash_number = '01700000000' WHERE id IN (?, ?)", owner, renter);
        decide(id, "400");
        accountService.delete(renter);
        assertNull(damageService.getClaim(claim(id)).renterStatement());
        assertNotNull(damageService.getClaim(claim(id)).ownerStatement());
        accountService.delete(owner);
        assertNull(damageService.getClaim(claim(id)).ownerStatement());
    }

    @Test
    void migrationsRunAgainWithTheNewValues() {
        Long open = damaged(1, "1000", 400);
        Long waiting = accepted(5, 1, "1000");
        blockOwner();
        ownerAppealService.create(owner, "Sorry");
        for (String name : List.of("019_machine_rental", "020_machine_handover_chat", "026_disputes_appeals", "028_settings_announcements",
                "029_admin_insights", "031_rental_deposit", "033_damage_claims_owner_appeals")) {
            ResourceDatabasePopulator migration = new ResourceDatabasePopulator(new ClassPathResource("migrations/" + name + ".sql"));
            migration.setSqlScriptEncoding("UTF-8");
            migration.execute(dataSource);
        }
        assertEquals("DISPUTED", view(open).status());
        assertEquals("AWAITING_PAYMENT", view(waiting).status());
    }

    // Access

    @Test
    void onlyAdminsSeeAndDecide() throws Exception {
        Long id = damaged(1, "1000", 400);
        chatService.send(owner, -id, "Look at the handle");
        String claim = "damage-claims/" + claim(id);
        for (String path : List.of("damage-claims", claim, "owner-appeals", "rentals/overdue", "rentals/" + id)) {
            mvc.perform(get("/api/admin/" + path)).andExpect(status().isUnauthorized());
            mvc.perform(as(renter, get("/api/admin/" + path))).andExpect(status().isForbidden());
            mvc.perform(as(owner, get("/api/admin/" + path))).andExpect(status().isForbidden());
            mvc.perform(as(admin, get("/api/admin/" + path))).andExpect(status().isOk());
        }
        for (String path : List.of(claim + "/decide", claim + "/chat", "owner-appeals/1/decide")) {
            mvc.perform(json(post("/api/admin/" + path), "{}")).andExpect(status().isUnauthorized());
            mvc.perform(as(renter, json(post("/api/admin/" + path), "{}"))).andExpect(status().isForbidden());
            mvc.perform(as(owner, json(post("/api/admin/" + path), "{}"))).andExpect(status().isForbidden());
        }
        for (String body : List.of("{\"approve\": true, \"reason\": \"x\"}", "{\"approve\": true, \"amount\": 5, \"reason\": \" \"}",
                "{\"approve\": true, \"amount\": -5, \"reason\": \"x\"}", "{\"approve\": false, \"amount\": 5, \"reason\": \"x\"}")) {
            mvc.perform(as(admin, json(post("/api/admin/" + claim + "/decide"), body))).andExpect(status().isBadRequest());
        }
        mvc.perform(as(admin, post("/api/admin/" + claim + "/chat")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.messages[0].text").value("Look at the handle"));
        assertEquals(1, count("admin_audit_log WHERE action = 'READ_CHAT' AND target_id = ?", claim(id)));

        UUID photo = view(id).returnPhotos().getFirst();
        mvc.perform(as(admin, get("/api/admin/rentals/" + id + "/photos/" + photo))).andExpect(status().isOk());
        mvc.perform(as(renter, get("/api/admin/rentals/" + id + "/photos/" + photo))).andExpect(status().isForbidden());
        mvc.perform(as(renter, get("/api/rentals/" + id + "/photos/" + photo))).andExpect(status().isOk());
        mvc.perform(as(user(UserRole.CUSTOMER), get("/api/rentals/" + id + "/photos/" + photo))).andExpect(status().isNotFound());
        assertNotNull(adminBookings.getRental(id).returnPhotosAt());

        for (String path : List.of("/api/rentals/" + id + "/damage", "/api/rentals/" + id + "/damage/statement", "/api/owner-appeals")) {
            mvc.perform(json(post(path), "{\"text\": \"x\", \"amount\": 5}")).andExpect(status().isUnauthorized());
        }
        mvc.perform(as(admin, json(post("/api/owner-appeals"), "{\"text\": \"x\"}"))).andExpect(status().isForbidden());
        mvc.perform(as(owner, json(post("/api/rentals/" + id + "/damage"), "{\"text\": \"x\", \"amount\": 0}")))
                .andExpect(status().isBadRequest());
        mvc.perform(as(admin, get("/api/admin/counts"))).andExpect(status().isOk()).andExpect(jsonPath("$.damageClaims").isNumber());
    }

    // Appeals of blocked owners

    @Test
    void acceptedAppealStartsAgainWithTheFullRadius() {
        assertStatus(HttpStatus.CONFLICT, () -> ownerAppealService.create(owner, "Not blocked"));
        blockOwner();
        MyMachines blocked = machineService.getOwn(owner);
        assertTrue(blocked.blocked());
        assertNull(blocked.appeal().status());
        assertEquals("OPEN", ownerAppealService.create(owner, "My truck broke down").appeal().status());
        assertStatus(HttpStatus.CONFLICT, () -> ownerAppealService.create(owner, "Again"));

        Long appeal = appeal();
        assertEquals(11, ownerAppealService.getAppeal(appeal).causes().size());
        OwnerAppealDetails decided = ownerAppealService.decide(admin, appeal, new DecideAppeal(true, "Fair enough"));
        assertEquals("ACCEPTED", decided.appeal().status());
        assertEquals(11, decided.causes().size());
        assertEquals(Type.OWNER_APPEAL_ACCEPTED, latest(owner).type());
        assertStatus(HttpStatus.CONFLICT, () -> ownerAppealService.decide(admin, appeal, new DecideAppeal(false, "No")));
        assertEquals(1, count("admin_audit_log WHERE action = 'DECIDE_OWNER_APPEAL' AND target_id = ?", appeal));

        MyMachines free = machineService.getOwn(owner);
        assertEquals(20, free.radiusKm());
        assertFalse(free.blocked());
        assertNull(free.appeal());
        assertEquals(1, machineService.search(renter, "", null, 0).items().size());
        assertEquals(11, count("machine_rental_history WHERE cancel_reason = 'MACHINE_BROKEN' AND actor_id = ?", owner));

        // The next block is a new one. Everything in this test happens at the same moment, so the past is moved back.
        jdbc.update("UPDATE machine_rental_history SET created_at = NOW() - INTERVAL '2 days' WHERE actor_id = ?", owner);
        jdbc.update("UPDATE owner_appeals SET created_at = NOW() - INTERVAL '1 day', decided_at = NOW() - INTERVAL '1 day' WHERE id = ?", appeal);
        cancelAsOwner();
        assertEquals(19, machineService.getOwn(owner).radiusKm());
        for (int i = 0; i < 10; i++) {
            cancelAsOwner();
        }
        assertTrue(machineService.getOwn(owner).blocked());
        ownerAppealService.create(owner, "Once more");
        assertEquals(11, ownerAppealService.getAppeal(appeal()).causes().size());
        assertEquals(11, ownerAppealService.getAppeal(appeal).causes().size());
    }

    @Test
    void rejectedAppealIsFinalForThisBlock() {
        blockOwner();
        ownerAppealService.create(owner, "Please");
        ownerAppealService.decide(admin, appeal(), new DecideAppeal(false, "Too many"));
        MyMachines mine = machineService.getOwn(owner);
        assertTrue(mine.blocked());
        assertEquals("REJECTED", mine.appeal().status());
        assertEquals("Too many", mine.appeal().decisionReason());
        assertStatus(HttpStatus.CONFLICT, () -> ownerAppealService.create(owner, "Please, please"));
        assertEquals(Type.OWNER_APPEAL_REJECTED, latest(owner).type());
    }

    // Overdue

    @Test
    void overdueMachineShowsTheNextRental() {
        Long id = inUse(1, "1000");
        Long next = accepted(3, 1, "1000");
        assertTrue(overdue(id).isEmpty());
        jdbc.update("UPDATE machine_rentals SET start_at = NOW() - INTERVAL '2 days', end_at = NOW() - INTERVAL '1 day' WHERE id = ?", id);
        OverdueRental row = overdue(id).orElseThrow();
        assertEquals(renter, row.renter().id());
        assertEquals(owner, row.owner().id());
        assertEquals(next, row.next().id());
        machineService.giveBack(renter, id, CAMERA);
        assertTrue(overdue(id).isEmpty());
    }

    @Test
    void ownerReportsAMachineThatIsNotBackAndAnAdminReminds() throws Exception {
        Long id = inUse(1, "1000");
        assertStatus(HttpStatus.GONE, () -> machineService.reportNotBack(owner, id));
        mvc.perform(as(admin, json(post("/api/admin/rentals/" + id + "/remind"), "{\"reason\": \"Too early\"}")))
                .andExpect(status().isConflict());
        lateByOneDay(id);
        assertStatus(HttpStatus.GONE, () -> machineService.reportNotBack(renter, id));
        assertStatus(HttpStatus.GONE, () -> machineService.reportNotBack(user(UserRole.CUSTOMER), id));
        assertNull(overdue(id).orElseThrow().notBackReportedAt());
        int open = notBack();

        assertNotNull(machineService.reportNotBack(owner, id).notBackReportedAt());
        assertEquals(Type.RENT_RETURN_REJECTED, latest(renter).type());
        assertStatus(HttpStatus.GONE, () -> machineService.reportNotBack(owner, id));
        assertNotNull(overdue(id).orElseThrow().notBackReportedAt());
        assertEquals(open + 1, notBack());

        adminBookings.remind(admin, id, " Please call the owner ");
        assertEquals(Type.RENT_RETURN_REMINDER, latest(renter).type());
        assertEquals("Please call the owner", latest(renter).subject());
        assertStatus(HttpStatus.CONFLICT, () -> adminBookings.remind(admin, id, "Please call the owner"));
        assertEquals(1, count("admin_audit_log WHERE action = 'REMIND_RENTER' AND target_id = ?", id));
        // The deposit is held until the machine is really back.
        assertPaidOut(0, id, owner);

        machineService.giveBack(renter, id, CAMERA);
        assertEquals(open, notBack());
        assertStatus(HttpStatus.CONFLICT, () -> adminBookings.remind(admin, id, "Again"));
    }

    // Helpers

    private int notBack() {
        return jdbc.queryForObject(
                "SELECT COUNT(*) FROM machine_rentals WHERE status = 'IN_USE' AND not_back_reported_at IS NOT NULL", Integer.class);
    }

    private Optional<OverdueRental> overdue(Long id) {
        return adminBookings.getOverdue(0).items().stream().filter(row -> row.id().equals(id)).findFirst();
    }

    private Rental ask(Long customer, int inDays, int days, String price) {
        OffsetDateTime start = LocalDate.now(BANGLADESH).plusDays(inDays).atTime(10, 0).atZone(BANGLADESH).toOffsetDateTime();
        return machineService.rent(customer, machine, new RentRequest(start, days, false, new BigDecimal(price), null));
    }

    private Long accepted(int inDays, int days, String price) {
        Long id = ask(renter, inDays, days, price).id();
        machineService.accept(owner, id);
        return id;
    }

    private Long paid(int inDays, int days, String price) {
        Long id = accepted(inDays, days, price);
        assertEquals(Result.SUCCESS, arrives(startPayment(id), "500", false));
        return id;
    }

    private Long inUse(int days, String price) {
        Long id = paid(0, days, price);
        machineService.handOver(owner, id, CAMERA);
        machineService.answerHandover(renter, id, true);
        return id;
    }

    private Long returned(int days, String price) {
        Long id = inUse(days, price);
        machineService.giveBack(renter, id, CAMERA);
        return id;
    }

    private Long damaged(int days, String price, int claimed) {
        Long id = returned(days, price);
        damageService.report(owner, id, "The handle is broken", taka(claimed));
        return id;
    }

    /** @param approved null to reject it */
    private void decide(Long rental, String approved) {
        damageService.decide(admin, claim(rental),
                new DecideDamage(approved != null, approved == null ? null : new BigDecimal(approved), "Because"));
    }

    private Long claim(Long rental) {
        return jdbc.queryForObject("SELECT id FROM rental_damage_claims WHERE rental_id = ?", Long.class, rental);
    }

    private Long appeal() {
        return jdbc.queryForObject("SELECT MAX(id) FROM owner_appeals WHERE user_id = ?", Long.class, owner);
    }

    private void blockOwner() {
        for (int i = 0; i < 11; i++) {
            cancelAsOwner();
        }
    }

    private void cancelAsOwner() {
        // A new renter each time, since requests per hour are limited.
        Long customer = user(UserRole.CUSTOMER);
        Long id = ask(customer, 9, 1, "1000").id();
        machineService.accept(owner, id);
        machineService.confirmPaid(id, customer);
        machineService.cancel(owner, id, OWNER_WHY);
    }

    /** Returns the transaction id of the new payment. */
    private String startPayment(Long rental) {
        paymentService.startDeposit(renter, rental);
        return jdbc.queryForObject("SELECT tran_id FROM advance_payments WHERE rental_id = ? ORDER BY id DESC LIMIT 1", String.class, rental);
    }

    private Result arrives(String tranId, String amount, boolean risky) {
        when(gateway.verify(tranId)).thenReturn(Optional.of(
                new Verified(tranId, tranId, new BigDecimal(amount), "BDT", "bank", "VISA", risky)));
        return paymentService.complete(tranId, tranId);
    }

    private Long payment(String tranId) {
        return jdbc.queryForObject("SELECT id FROM advance_payments WHERE tran_id = ?", Long.class, tranId);
    }

    private void lateByOneDay(Long id) {
        jdbc.update("UPDATE machine_rentals SET start_at = NOW() - INTERVAL '49 hours', end_at = NOW() - INTERVAL '1 hour' WHERE id = ?", id);
    }

    private void firstDayIsOver(Long id) {
        jdbc.update("UPDATE machine_rentals SET start_at = NOW() - INTERVAL '25 hours', end_at = NOW() - INTERVAL '1 hour' WHERE id = ?", id);
    }

    private void answerTimeIsOver(Long id) {
        jdbc.update("UPDATE machine_rentals SET return_submitted_at = NOW() - INTERVAL '13 hours' WHERE id = ?", id);
    }

    private Rental view(Long id) {
        return machineService.getRental(renter, id);
    }

    /** What was really paid out, and what the app shows. */
    private void assertShares(Long id, int toOwner, int toRenter, int kept, int cash) {
        assertPaidOut(toOwner, id, owner);
        assertPaidOut(toRenter, id, renter);
        assertMoney(toOwner, view(id).deposit().toOwner());
        assertMoney(toRenter, view(id).deposit().toRenter());
        assertMoney(kept, view(id).deposit().toKormoBazar());
        assertMoney(cash, view(id).deposit().cash());
    }

    private void assertPaidOut(int expected, Long rental, Long userId) {
        assertMoney(expected, jdbc.queryForObject("""
                SELECT COALESCE(SUM(o.amount), 0) FROM payouts o JOIN advance_payments a ON a.id = o.payment_id
                WHERE a.rental_id = ? AND o.user_id = ?
                """, BigDecimal.class, rental, userId));
    }

    private static void assertMoney(int expected, BigDecimal actual) {
        assertEquals(0, taka(expected).compareTo(actual), () -> "Expected " + expected + " but got " + actual);
    }

    private static BigDecimal taka(int amount) {
        return BigDecimal.valueOf(amount);
    }

    private int count(String from, Long id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + from, Integer.class, id);
    }

    private Notification latest(Long userId) {
        return notificationService.getLatest(userId).items().getFirst();
    }

    private static void assertStatus(HttpStatus expected, Executable action) {
        assertEquals(expected, assertThrows(ApiException.class, action).getStatus());
    }

    private MockHttpServletRequestBuilder as(Long userId, MockHttpServletRequestBuilder request) {
        return request.header("Authorization", "Bearer " + tokenService.createAccessToken(userId));
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private Long machine() {
        Long tools = jdbc.queryForObject("SELECT id FROM categories WHERE name = 'Tools' AND domain = 'MACHINERY'", Long.class);
        return machineService.create(owner, new SaveMachine(tools, "Money test drill", Condition.GOOD, RentUnit.DAILY,
                new BigDecimal("1000"), null, null, "House 7, Road 2, Testpur, Farcity", LAT, LNG, List.of(PHOTO))).id();
    }

    private Long user(UserRole role) {
        String unique = UUID.randomUUID().toString();
        User user = new User();
        user.setFullName("Money User");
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
