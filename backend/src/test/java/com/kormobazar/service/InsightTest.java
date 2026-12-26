package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.config.MatchingSettings;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CreateWorkRequest;
import com.kormobazar.dto.InsightDtos.Audience;
import com.kormobazar.dto.InsightDtos.ChangeSettings;
import com.kormobazar.dto.InsightDtos.CheckHint;
import com.kormobazar.dto.InsightDtos.Dashboard;
import com.kormobazar.dto.InsightDtos.DemandArea;
import com.kormobazar.dto.InsightDtos.FailedSearches;
import com.kormobazar.dto.InsightDtos.Hint;
import com.kormobazar.dto.InsightDtos.HintKind;
import com.kormobazar.dto.InsightDtos.Numbers;
import com.kormobazar.dto.InsightDtos.SendAnnouncement;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.UpdateWorkerRequest;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.AnnouncementRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.service.SslCommerzClient.Verified;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.transaction.AfterTransaction;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

/** Dashboard, insights, settings, announcements and export on the real database. Everything is rolled back. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class InsightTest {

    /** Nobody else is here. */
    private static final double LAT = -48.0;
    private static final double LNG = -140.0;

    @Autowired
    private MockMvc mvc;
    @Autowired
    private InsightService insights;
    @Autowired
    private AdminSettingsService settingsService;
    @Autowired
    private MatchingSettings settings;
    @Autowired
    private AnnouncementService announcements;
    @Autowired
    private WorkRequestService workRequestService;
    @Autowired
    private WorkerService workerService;
    @Autowired
    private PaymentService paymentService;
    @Autowired
    private TokenService tokenService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private EntityManager entityManager;
    @Autowired
    private JdbcTemplate jdbc;
    @MockitoSpyBean
    private AnnouncementRepository announcementRepository;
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

    /** The settings are also kept in memory, where a rollback does not reach. */
    @AfterTransaction
    void forgetSettings() {
        settings.reload();
    }

    @Test
    void onlyAdminsReachInsightsSettingsAnnouncementsAndExports() throws Exception {
        work(customer, "LIVE", "CONFIRMED", "OPEN");
        for (String path : List.of("dashboard", "dashboard?days=30", "insights/demand", "insights/demand?category=" + mason,
                "insights/failed", "insights/failed?category=" + mason, "insights/hints", "settings", "announcements",
                "announcements/audience?audience=ALL")) {
            assertGuarded(path, false);
            mvc.perform(as(admin, get("/api/admin/" + path))).andExpect(status().isOk());
        }
        for (String path : List.of("insights/hints/check", "settings", "announcements")) {
            assertGuarded(path, true);
            mvc.perform(as(admin, json(post("/api/admin/" + path)))).andExpect(status().isBadRequest());
        }
        for (String list : List.of("work", "jobs", "rentals", "payments", "payouts")) {
            assertGuarded("export/" + list, true);
            String csv = mvc.perform(as(admin, post("/api/admin/export/" + list + "?q=Insight&status=CONFIRMED&from=2020-01-01")))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
            assertTrue(csv.startsWith("\uFEFF\"ID\""), csv);
            assertEquals(list.equals("work") ? 2 : 1, csv.lines().count(), list);
        }
        assertEquals(5, jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_audit_log WHERE action = 'EXPORT_DATA' AND admin_id = ?", Integer.class, admin));
    }

    @Test
    void dashboardCountsKnownEventsInTheirPeriod() {
        Dashboard before = insights.getDashboard(7);
        user(UserRole.WORKER);
        // Confirmed today, cancelled today, and one that was made and completed in the days before.
        work(customer, "LIVE", "CONFIRMED", "HELD");
        work(customer, "LIVE", "CANCELLED", "CONFIRMED");
        Long old = work(customer, "DIRECT", "COMPLETED", "CONFIRMED");
        jdbc.update("UPDATE work_requests SET created_at = NOW() - INTERVAL '7 days', completed_at = NOW() - INTERVAL '7 days' WHERE id = ?", old);
        // A paid advance of cancelled work: 400 shared out, 100 kept.
        Long cancelled = work(customer, "DIRECT", "CANCELLED", "CONFIRMED");
        Long payment = jdbc.queryForObject("""
                INSERT INTO advance_payments (request_id, payer_id, tran_id, amount, status, paid_at)
                VALUES (?, ?, ?, 500, 'PAID', NOW()) RETURNING id
                """, Long.class, cancelled, customer, "insight-" + UUID.randomUUID().toString().substring(0, 18));
        jdbc.update("INSERT INTO payouts (payment_id, user_id, amount) VALUES (?, ?, 200), (?, ?, 200)",
                payment, customer, payment, user(UserRole.WORKER));

        Dashboard after = insights.getDashboard(7);
        Numbers a = before.now();
        Numbers b = after.now();
        assertEquals(2, b.newUsers() - a.newUsers());
        assertEquals(3, b.workRequests() - a.workRequests());
        assertEquals(1, b.confirmed() - a.confirmed());
        assertEquals(0, b.completed() - a.completed());
        assertEquals(2, b.cancelled() - a.cancelled());
        assertEquals(0, new BigDecimal("100").compareTo(b.kept().subtract(a.kept())));
        assertEquals(1, after.before().workRequests() - before.before().workRequests());
        assertEquals(1, after.before().completed() - before.before().completed());
        assertEquals(7, after.days().size());
        assertEquals(3, after.days().getLast().requests() - before.days().getLast().requests());
        assertTrue(after.categories().stream().anyMatch(row -> row.name().equals("Mason") && row.count() >= 3));
        assertEquals(List.of("REPORTS", "DISPUTES", "APPEALS", "DAMAGE", "OWNER_APPEALS", "NOT_BACK", "PAYMENTS"),
                after.open().stream().map(open -> open.kind()).toList());
    }

    @Test
    void demandHidesAreasWithFewCustomersAndCountsWorkers() {
        work(customer, "LIVE", "OPEN", null);
        work(user(UserRole.CUSTOMER), "LIVE", "OPEN", null);
        assertTrue(demandHere().isEmpty());
        work(user(UserRole.CUSTOMER), "LIVE", "OPEN", null);
        worker();
        DemandArea area = demandHere().orElseThrow();
        assertEquals(3, area.requests());
        assertEquals(1, area.workers());
        assertEquals(0, area.online());
    }

    @Test
    void failedSearchesAreSplitByTheirCause() {
        String area = "Nowhere " + UUID.randomUUID();
        Long nobody = work(customer, "LIVE", "EXPIRED", "OPEN");
        Long silent = work(customer, "LIVE", "EXPIRED", "OPEN");
        jdbc.update("""
                INSERT INTO work_request_dispatches (request_id, worker_id, distance_m, status, expires_at)
                VALUES (?, ?, 100, 'EXPIRED', NOW())
                """, silent, worker());
        Long stopped = work(customer, "LIVE", "CANCELLED", "OPEN");
        // The customer let an offer run out, so somebody was found.
        Long held = work(customer, "LIVE", "EXPIRED", "HELD");
        for (Long id : List.of(nobody, silent, stopped, held)) {
            jdbc.update("UPDATE work_requests SET job_area = ? WHERE id = ?", area, id);
        }
        FailedSearches row = insights.getFailedSearches(mason, 7).stream().filter(found -> found.area().equals(area)).findFirst().orElseThrow();
        assertEquals(4, row.total());
        assertEquals(3, row.failed());
        assertEquals(1, row.nobodyNearby());
        assertEquals(1, row.nobodyAccepted());
        assertEquals(1, row.customerCancelled());
    }

    @Test
    void hintsAppearAndGoWhenChecked() {
        String bkash = "01" + (long) (Math.random() * 1e9);
        Long second = user(UserRole.CUSTOMER);
        jdbc.update("UPDATE users SET bkash_number = ? WHERE id IN (?, ?)", bkash, customer, second);
        for (int i = 0; i < 5; i++) {
            Long id = work(customer, "DIRECT", "CANCELLED", "CONFIRMED");
            jdbc.update("UPDATE work_request_history SET actor_id = ? WHERE request_id = ?", customer, id);
        }
        Hint shared = hint(HintKind.SHARED_BKASH).orElseThrow();
        assertEquals(2, shared.count());
        assertEquals(5, hint(HintKind.CANCELLATIONS).orElseThrow().count());
        insights.checkHint(admin, new CheckHint(shared.key(), "A family"));
        assertTrue(hint(HintKind.SHARED_BKASH).isEmpty());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ApiException.class,
                () -> insights.checkHint(admin, new CheckHint(shared.key(), "Again"))).getStatus());
        assertEquals(2, jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_audit_log WHERE action = 'CHECK_HINT' AND admin_id = ?", Integer.class, admin));
    }

    @Test
    void changedAdvanceLeavesExistingBookingsAlone() {
        Long worker = worker();
        Long old = booking(worker, 1);
        settingsService.change(admin, new ChangeSettings(
                Map.of("ADVANCE_AMOUNT", 700, "CANCEL_CUSTOMER_SHARE", 300, "CANCEL_WORKER_SHARE", 100), "Test"));
        Long fresh = booking(worker, 3);
        assertEquals(500, pay(old));
        assertEquals(700, pay(fresh));
        for (Long id : List.of(old, fresh)) {
            workRequestService.cancel(customer, id, new CancelRequest(CancelRequest.Reason.CHANGED_PLAN, null));
        }
        assertPaidOut(200, old, customer);
        assertPaidOut(200, old, worker);
        assertPaidOut(300, fresh, customer);
        assertPaidOut(100, fresh, worker);
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_audit_log WHERE action = 'CHANGE_SETTINGS' AND admin_id = ?", Integer.class, admin));
        assertThrows(ApiException.class, () -> settingsService.change(admin,
                new ChangeSettings(Map.of("CANCEL_CUSTOMER_SHARE", 700), "More than the advance")));
    }

    @Test
    void announcementGoesOnAfterAnErrorAndReachesEverybodyOnce() {
        // More than one batch. The first one that is open is sent first, so older ones have to be out of the way.
        jdbc.update("UPDATE announcements SET finished_at = NOW() WHERE finished_at IS NULL");
        jdbc.update("""
                INSERT INTO users (full_name, username, email, password_hash, role)
                SELECT 'Insight Many', 'insight-many-' || i, 'insight-many-' || i || '@test.invalid', 'x', 'CUSTOMER'
                FROM generate_series(1, 600) i
                """);
        Long deleted = user(UserRole.CUSTOMER);
        jdbc.update("UPDATE users SET is_active = FALSE WHERE id = ?", deleted);
        Long worker = user(UserRole.WORKER);
        SendAnnouncement message = new SendAnnouncement(UUID.randomUUID(), Audience.CUSTOMER, "বার্তা", "Message", false, "Test");
        announcements.create(admin, message);
        assertThrows(ApiException.class, () -> announcements.create(admin, message));
        Long id = jdbc.queryForObject("SELECT id FROM announcements WHERE admin_id = ?", Long.class, admin);
        int people = announcements.countRecipients(Audience.CUSTOMER);

        announcements.sendNext();
        assertEquals(500, sent(id));
        doThrow(new IllegalStateException("Broken")).when(announcementRepository).saveBatch(any(), anyInt());
        assertThrows(RuntimeException.class, () -> announcements.sendNext());
        assertEquals(500, sent(id));
        doCallRealMethod().when(announcementRepository).saveBatch(any(), anyInt());
        // As if the progress had been lost: nobody gets the message a second time.
        jdbc.update("UPDATE announcements SET last_user_id = 0 WHERE id = ?", id);
        for (int i = 0; i < people / 500 + 3; i++) {
            announcements.sendNext();
        }
        assertEquals(people, sent(id));
        assertEquals(people, jdbc.queryForObject("SELECT sent FROM announcements WHERE id = ? AND finished_at IS NOT NULL", Integer.class, id));
        assertFalse(got(id, deleted));
        assertFalse(got(id, worker));
        assertFalse(got(id, admin));
        assertTrue(got(id, customer));
    }

    // Helpers

    private int sent(Long id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM notifications WHERE type = 'ANNOUNCEMENT' AND link_id = ?", Integer.class, id);
    }

    private boolean got(Long id, Long userId) {
        return jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM notifications WHERE type = 'ANNOUNCEMENT' AND link_id = ? AND user_id = ?)",
                Boolean.class, id, userId);
    }

    private Optional<DemandArea> demandHere() {
        return insights.getDemand(mason, 7).stream().filter(area -> Math.abs(area.latitude() - LAT) < 0.02).findFirst();
    }

    private Optional<Hint> hint(HintKind kind) {
        return insights.getHints().items().stream()
                .filter(hint -> hint.kind() == kind && hint.users().stream().anyMatch(user -> user.id().equals(customer))).findFirst();
    }

    /** @param from the status before this one, null for work that is still as it was made */
    private Long work(Long by, String kind, String status, String from) {
        // Only one live search per customer can be open, and these are all history.
        Long id = jdbc.queryForObject("""
                INSERT INTO work_requests (customer_id, category_id, kind, status, offer_amount, job_area, job_address, job_location,
                                           start_at, end_at, search_expires_at)
                VALUES (?, ?, ?, ?, 800, 'Testpur', 'House 1', ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
                        NOW(), NOW() + INTERVAL '4 hours', NOW() + INTERVAL '10 minutes') RETURNING id
                """, Long.class, by, mason, kind, status, LNG, LAT);
        if (from != null) {
            jdbc.update("INSERT INTO work_request_history (request_id, from_status, to_status) VALUES (?, ?, ?)", id, from, status);
        }
        return id;
    }

    /** On a later day at the price of the worker, so it waits for the advance. */
    private Long booking(Long worker, int inDays) {
        OffsetDateTime start = OffsetDateTime.now().plusDays(inDays).plusMinutes(1);
        return workRequestService.create(customer, new CreateWorkRequest(worker, null, mason, null, new BigDecimal("800"),
                "Testpur", "House 1", LAT, LNG, start, start.plusHours(4))).id();
    }

    /** Pays the advance and returns its amount. */
    private int pay(Long work) {
        paymentService.start(customer, work);
        Map<String, Object> row = jdbc.queryForMap("SELECT tran_id, amount FROM advance_payments WHERE request_id = ?", work);
        String tranId = (String) row.get("tran_id");
        BigDecimal amount = (BigDecimal) row.get("amount");
        when(gateway.verify(tranId)).thenReturn(Optional.of(new Verified(tranId, tranId, amount, "BDT", "bank", "VISA", false)));
        assertEquals(PaymentService.Result.SUCCESS, paymentService.complete(tranId, tranId));
        return amount.intValue();
    }

    private void assertPaidOut(int expected, Long work, Long userId) {
        assertEquals(expected, jdbc.queryForObject("""
                SELECT COALESCE(SUM(o.amount), 0) FROM payouts o JOIN advance_payments a ON a.id = o.payment_id
                WHERE a.request_id = ? AND o.user_id = ?
                """, BigDecimal.class, work, userId).intValue());
    }

    private void assertGuarded(String path, boolean writes) throws Exception {
        String url = "/api/admin/" + path;
        mvc.perform(writes ? json(post(url)) : get(url)).andExpect(status().isUnauthorized());
        for (Long other : List.of(customer, user(UserRole.WORKER))) {
            mvc.perform(as(other, writes ? json(post(url)) : get(url))).andExpect(status().isForbidden());
        }
    }

    private MockHttpServletRequestBuilder as(Long userId, MockHttpServletRequestBuilder request) {
        return request.header("Authorization", "Bearer " + tokenService.createAccessToken(userId));
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request) {
        return request.contentType(MediaType.APPLICATION_JSON).content("{}");
    }

    private Long worker() {
        Long id = user(UserRole.WORKER);
        workerService.updateAccount(id, new UpdateWorkerRequest(
                new UpdateProfileRequest("Insight Worker", "0" + (long) (Math.random() * 1e12), null, null),
                Set.of(mason), new BigDecimal("800"), 2, 10));
        entityManager.flush();
        return id;
    }

    private Long user(UserRole role) {
        String unique = UUID.randomUUID().toString();
        User user = new User();
        user.setFullName("Insight User");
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
