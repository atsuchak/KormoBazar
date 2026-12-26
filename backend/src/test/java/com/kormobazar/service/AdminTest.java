package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.AuditEntry;
import com.kormobazar.dto.AdminDtos.RecordKind;
import com.kormobazar.dto.AdminDtos.UserDetails;
import com.kormobazar.dto.AdminDtos.UserRow;
import com.kormobazar.dto.AdminDtos.UserStatus;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CreateJobRequest;
import com.kormobazar.dto.CreateWorkRequest;
import com.kormobazar.dto.GigRequest;
import com.kormobazar.dto.GigRequest.PriceUnit;
import com.kormobazar.dto.LoginRequest;
import com.kormobazar.dto.MachineDtos.Condition;
import com.kormobazar.dto.MachineDtos.Machine;
import com.kormobazar.dto.MachineDtos.RentRequest;
import com.kormobazar.dto.MachineDtos.RentUnit;
import com.kormobazar.dto.MachineDtos.SaveMachine;
import com.kormobazar.dto.NotificationResponses.Notification;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.dto.PresenceRequest;
import com.kormobazar.dto.ReviewDtos.CreateReview;
import com.kormobazar.dto.SignupRequest;
import com.kormobazar.dto.StartRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.UpdateWorkerRequest;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.UserRepository;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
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

/** Admin access, audit log and suspension against the real database. Every test is rolled back. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminTest {

    // Far from Bangladesh, so real workers in a shared database never match.
    private static final double LAT = -45.0;
    private static final double LNG = -140.0;
    private static final String ADMIN_EMAIL = "test-admin@test.invalid";
    private static final String PHOTO = "data:image/jpeg;base64,/9j/2Q==";
    private static final CancelRequest CUSTOMER_WHY = new CancelRequest(CancelRequest.Reason.CHANGED_PLAN, null);
    private static final CancelRequest WORKER_WHY = new CancelRequest(CancelRequest.Reason.TOO_FAR, null);

    @Autowired
    private MockMvc mvc;
    @Autowired
    private AdminService adminService;
    @Autowired
    private AdminLoginService adminLogin;
    @Autowired
    private AuthService authService;
    @Autowired
    private TokenService tokenService;
    @Autowired
    private PasswordHasher passwordHasher;
    @Autowired
    private LoginAttemptLimiter limiter;
    @Autowired
    private AccountService accountService;
    @Autowired
    private WorkRequestService workRequestService;
    @Autowired
    private WorkerService workerService;
    @Autowired
    private JobPostService jobPostService;
    @Autowired
    private MachineService machineService;
    @Autowired
    private MarketplaceService marketplaceService;
    @Autowired
    private CustomerDashboardService dashboardService;
    @Autowired
    private ChatService chatService;
    @Autowired
    private ReviewService reviewService;
    @Autowired
    private NotificationService notificationService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private EntityManager entityManager;
    @Autowired
    private JdbcTemplate jdbc;
    @MockitoSpyBean
    private AuditRepository auditRepository;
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
        limiter.reset("admin:" + ADMIN_EMAIL);
    }

    @Test
    void onlyAdminsReachAdminEndpoints() throws Exception {
        List<String> reads = List.of("/users", "/users/" + customer, "/users/" + customer + "/records?kind=WORK", "/audit");
        List<String> writes = List.of("warn", "suspend", "unsuspend", "notes");
        Long suspendedAdmin = user(UserRole.ADMIN);
        jdbc.update("UPDATE users SET suspended_at = NOW() WHERE id = ?", suspendedAdmin);
        entityManager.clear();
        for (Long caller : new Long[] {null, customer, user(UserRole.WORKER), suspendedAdmin}) {
            int expected = caller == null ? 401 : 403;
            for (String path : reads) {
                mvc.perform(as(caller, get("/api/admin" + path))).andExpect(status().is(expected));
            }
            for (String action : writes) {
                mvc.perform(as(caller, reason(action, "No"))).andExpect(status().is(expected));
            }
        }
        for (String path : reads) {
            mvc.perform(as(admin, get("/api/admin" + path))).andExpect(status().isOk());
        }
        mvc.perform(as(admin, reason("suspend", " "))).andExpect(status().isBadRequest());
        mvc.perform(as(admin, reason("suspend", "Fake posts"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.user.status").value("SUSPENDED"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
        mvc.perform(as(admin, reason("suspend", "Fake posts"))).andExpect(status().isConflict());

        // The role is read again each time, so the same token stops working at once.
        jdbc.update("UPDATE users SET role = 'CUSTOMER' WHERE id = ?", admin);
        entityManager.clear();
        mvc.perform(as(admin, get("/api/admin/users"))).andExpect(status().isForbidden());
    }

    @Test
    void adminsStayOutOfTheCustomerAndWorkerApps() throws Exception {
        for (String path : List.of("/api/customer/dashboard", "/api/customer/work-requests", "/api/customer/jobs", "/api/worker/home",
                "/api/chats", "/api/reviews/pending", "/api/machines/mine", "/api/rentals")) {
            int status = mvc.perform(as(admin, get(path))).andReturn().getResponse().getStatus();
            assertTrue(status == 403 || status == 404, path + " answered " + status);
        }
        assertForbidden(() -> dashboardService.getDashboard(admin));
        assertForbidden(() -> chatService.getChats(admin));
        assertForbidden(() -> reviewService.getPending(admin));
        assertForbidden(() -> machineService.getOwn(admin));
        assertForbidden(() -> accountService.delete(admin));
    }

    @Test
    void adminSignsInWithACodeFromTheMailbox() {
        adminLogin.sendCode("nobody@test.invalid");
        adminLogin.sendCode(userRepository.findById(customer).orElseThrow().getEmail());
        verify(emailService, never()).sendAdminCode(any(), any(), anyLong());
        assertStatus(HttpStatus.CONFLICT, () -> authService.signup(
                new SignupRequest("Thief", "Test-Admin@test.invalid", "pass1234", UserRole.CUSTOMER)));

        String replaced = newCode();
        String code = newCode();
        assertEquals(0, count("admin_login_codes WHERE code_hash = ?", code));
        if (!replaced.equals(code)) {
            assertStatus(HttpStatus.UNAUTHORIZED, () -> adminLogin.login(ADMIN_EMAIL, replaced));
        }
        var session = adminLogin.login(" TEST-ADMIN@test.invalid", code);
        assertEquals(UserRole.ADMIN, session.role());
        assertStatus(HttpStatus.UNAUTHORIZED, () -> adminLogin.login(ADMIN_EMAIL, code));
        // The second time it is the same account, and a password never works.
        assertEquals(session.id(), adminLogin.login(ADMIN_EMAIL, newCode()).id());
        jdbc.update("UPDATE users SET password_hash = ? WHERE id = ?", passwordHasher.hash("pass1234"), session.id());
        entityManager.clear();
        assertStatus(HttpStatus.UNAUTHORIZED, () -> authService.login(new LoginRequest(ADMIN_EMAIL, "pass1234")));
        authService.sendPasswordReset(ADMIN_EMAIL);
        verify(emailService, never()).sendPasswordReset(any(), any(), any(), anyLong());
    }

    @Test
    void codeEndsAfterFiveWrongTriesOrTenMinutes() {
        String code = newCode();
        String wrong = code.equals("00000000") ? "00000001" : "00000000";
        for (int i = 0; i < 5; i++) {
            assertStatus(HttpStatus.UNAUTHORIZED, () -> adminLogin.login(ADMIN_EMAIL, wrong));
        }
        assertStatus(HttpStatus.UNAUTHORIZED, () -> adminLogin.login(ADMIN_EMAIL, code));

        String late = newCode();
        jdbc.update("UPDATE admin_login_codes SET expires_at = NOW() - INTERVAL '1 second' WHERE email = ?", ADMIN_EMAIL);
        assertStatus(HttpStatus.UNAUTHORIZED, () -> adminLogin.login(ADMIN_EMAIL, late));
        newCode();
        newCode();
        newCode();
        assertStatus(HttpStatus.TOO_MANY_REQUESTS, () -> adminLogin.sendCode(ADMIN_EMAIL));
    }

    @Test
    void existingAccountOfTheAdminAddressIsTakenOverOnceNothingRuns() {
        jdbc.update("UPDATE users SET email = ? WHERE id = ?", ADMIN_EMAIL, customer);
        entityManager.clear();
        Long worker = onlineWorker();
        Long id = confirmedLive(worker);
        Long open = job(customer).id();
        String oldSession = tokenService.createRefreshToken(customer);
        String code = newCode();
        assertStatus(HttpStatus.CONFLICT, () -> adminLogin.login(ADMIN_EMAIL, code));
        assertEquals(1, count("users WHERE id = ? AND role = 'CUSTOMER'", customer));

        workRequestService.cancel(customer, id, CUSTOMER_WHY);
        assertEquals(UserRole.ADMIN, adminLogin.login(ADMIN_EMAIL, newCode()).role());
        assertEquals(1, count("users WHERE id = ? AND role = 'ADMIN'", customer));
        assertEquals(1, count("job_posts WHERE id = ? AND status = 'CANCELLED'", open));
        assertEquals(1, count("admin_audit_log WHERE action = 'ADMIN_ACCESS' AND target_id = ?", customer));
        assertStatus(HttpStatus.UNAUTHORIZED, () -> tokenService.refreshAccessToken(oldSession));
    }

    @Test
    void suspendedSidesFinishConfirmedWork() {
        Long worker = onlineWorker();
        Long id = confirmedLive(worker);
        adminService.suspend(admin, customer, "Rude messages");
        adminService.suspend(admin, worker, "Rude messages");
        entityManager.clear();
        assertEquals("Rude messages", workerService.getHome(worker).suspensionReason());
        assertEquals("Rude messages", dashboardService.getDashboard(customer).suspensionReason());

        assertEquals("CONFIRMED", workRequestService.getRequests(customer).getFirst().status());
        chatService.send(customer, id, "I am at home");
        jdbc.update("UPDATE work_requests SET start_at = NOW() WHERE id = ?", id);
        workRequestService.start(worker, id, new StartRequest(LAT, LNG));
        workRequestService.complete(worker, UserRole.WORKER, id);
        assertEquals("COMPLETED", workRequestService.complete(customer, UserRole.CUSTOMER, id).status());
        reviewService.create(customer, new CreateReview(id, 5, null));
    }

    @Test
    void acceptedRequestCanStillBeConfirmed() {
        Long worker = onlineWorker();
        Long id = request(customer);
        workRequestService.runMatching();
        workRequestService.accept(worker, workerService.getHome(worker).request().id());
        adminService.suspend(admin, worker, "Checking the account");
        assertEquals("CONFIRMED", workRequestService.confirm(customer, id).status());
    }

    @Test
    void suspendedCustomerStartsNothingNewAndOpenThingsClose() {
        Long worker = onlineWorker();
        Long other = worker();
        Long direct = workRequestService.create(customer, work(worker, today(), "900")).id();
        Long open = job(customer).id();
        workerService.apply(worker, open);
        Long unfilled = job(customer).id();
        jdbc.update("UPDATE job_posts SET start_at = NOW() - INTERVAL '1 hour' WHERE id = ?", unfilled);
        Machine machine = machine(other);
        Long rental = machineService.rent(customer, machine.id(), rent()).id();
        Long live = request(customer);
        workRequestService.runMatching();
        assertNotNull(workerService.getHome(worker).request());

        adminService.suspend(admin, customer, "Fake posts");
        for (Long id : List.of(direct, live)) {
            assertEquals(1, count("work_requests WHERE id = ? AND status = 'CANCELLED'", id));
        }
        for (Long id : List.of(open, unfilled)) {
            assertEquals(1, count("job_posts WHERE id = ? AND status = 'CANCELLED'", id));
        }
        assertEquals(1, count("machine_rentals WHERE id = ? AND status = 'CANCELLED'", rental));
        assertNull(workerService.getHome(worker).request());
        assertTrue(typesOf(worker).containsAll(List.of(Type.BOOKING_CANCELLED, Type.APPLICATION_REJECTED)));
        assertEquals(Type.RENT_CANCELLED, latest(other).type());
        assertEquals(Type.ACCOUNT_SUSPENDED, latest(customer).type());
        assertEquals("Fake posts", latest(customer).subject());

        for (Executable action : List.<Executable>of(
                () -> request(customer),
                () -> workRequestService.create(customer, work(worker, today(), "900")),
                () -> job(customer),
                () -> jobPostService.reschedule(customer, unfilled, today()),
                () -> machine(customer),
                () -> machineService.rent(customer, machine.id(), rent()))) {
            assertForbidden(action);
        }
        entityManager.clear();
        assertForbidden(() -> accountService.delete(customer));
    }

    @Test
    void suspendedWorkerIsHiddenAndStartsNothingNew() {
        Long worker = onlineWorker();
        String username = userRepository.findById(worker).orElseThrow().getUsername();
        var gig = workerService.createGig(worker, gig());
        Machine machine = machine(worker);
        Long direct = workRequestService.create(customer, work(worker, today(), "900")).id();
        Long rental = machineService.rent(customer, machine.id(), rent()).id();
        var job = job(customer);
        workerService.apply(worker, job.id());
        Long application = jobPostService.getJob(customer, job.id()).applicants().getFirst().applicationId();
        assertTrue(isListed(worker));

        adminService.suspend(admin, worker, "No licence");
        entityManager.clear();
        assertEquals(1, count("work_requests WHERE id = ? AND status = 'DECLINED'", direct));
        assertEquals(1, count("machine_rentals WHERE id = ? AND status = 'DECLINED'", rental));
        assertTrue(typesOf(customer).containsAll(List.of(Type.WORKER_DECLINED, Type.RENT_DECLINED)));
        assertFalse(workerService.getHome(worker).online());

        // Even with an online mark nobody finds the worker.
        jdbc.update("""
                UPDATE worker_profiles w SET is_online = TRUE, last_seen_at = NOW(), live_location = u.location
                FROM users u WHERE u.id = w.user_id AND u.id = ?""", worker);
        request(customer);
        workRequestService.runMatching();
        assertNull(workerService.getHome(worker).request());
        assertFalse(isListed(worker));
        assertStatus(HttpStatus.NOT_FOUND, () -> marketplaceService.getWorkerProfile(username));
        assertTrue(dashboardService.getGigs(customer, mason, 0).items().stream()
                .noneMatch(card -> card.workerId().equals(worker)));
        assertEquals(0, dashboardService.getWorkerMap(customer, LAT, LNG).workers().size());
        assertStatus(HttpStatus.NOT_FOUND, () -> machineService.get(customer, machine.id()));
        assertTrue(machineService.search(null, "admin test drill", null, 0).items().isEmpty());
        assertEquals(1, machineService.getOwn(worker).machines().size());
        assertEquals(0, jobPostService.getJob(customer, job.id()).applicants().size());

        for (Executable action : List.<Executable>of(
                () -> workerService.setPresence(worker, new PresenceRequest(true, LAT, LNG)),
                () -> workerService.createGig(worker, gig()),
                () -> workerService.updateGig(worker, gig.id(), gig()),
                () -> workerService.apply(worker, job(user(UserRole.CUSTOMER)).id()),
                () -> workRequestService.create(user(UserRole.CUSTOMER), work(worker, today(), "900")),
                () -> jobPostService.accept(customer, job.id(), application),
                () -> machine(worker),
                () -> machineService.update(worker, machine.id(), drill()),
                () -> machineService.accept(worker, rental))) {
            assertForbidden(action);
        }

        adminService.endSuspension(admin, worker, "Licence was sent");
        entityManager.clear();
        assertTrue(isListed(worker));
        assertNull(workerService.getHome(worker).suspensionReason());
        assertEquals(machine.id(), machineService.get(customer, machine.id()).id());
        assertEquals(1, count("work_requests WHERE id = ? AND status = 'DECLINED'", direct));
        workerService.setPresence(worker, new PresenceRequest(true, LAT, LNG));
        assertStatus(HttpStatus.CONFLICT, () -> adminService.endSuspension(admin, worker, "Again"));
    }

    @Test
    void cancelledWorkStartsNoNewSearchForASuspendedCustomer() {
        Long worker = onlineWorker();
        Long id = confirmedLive(worker);
        adminService.suspend(admin, customer, "Fake posts");
        workRequestService.cancelByWorker(worker, id, WORKER_WHY);
        assertEquals(0, count("work_requests WHERE replaces_id = ?", id));
        assertEquals(Type.WORKER_CANCELLED, latest(customer).type());
    }

    @Test
    void filledPostDoesNotOpenAgainAfterASuspension() {
        Long worker = worker();
        Long id = job(customer).id();
        workerService.apply(worker, id);
        jobPostService.accept(customer, id, jobPostService.getJob(customer, id).applicants().getFirst().applicationId());
        Long booking = jdbc.queryForObject("SELECT id FROM work_requests WHERE job_post_id = ?", Long.class, id);
        assertEquals("FILLED", jobPostService.getJob(customer, id).job().status());
        adminService.suspend(admin, customer, "Fake posts");
        assertEquals(1, count("work_requests WHERE id = ? AND status = 'CONFIRMED'", booking));
        workRequestService.cancelByWorker(worker, booking, WORKER_WHY);
        assertEquals("CANCELLED", jobPostService.getJob(customer, id).job().status());
    }

    @Test
    void everyActionIsLoggedOnceAndAdminsAreNoTarget() {
        adminService.warn(admin, customer, " Be polite ");
        assertEquals("Be polite", latest(customer).subject());
        assertStatus(HttpStatus.CONFLICT, () -> adminService.warn(admin, customer, "Be polite"));
        adminService.addNote(admin, customer, "Called on Monday");
        adminService.suspend(admin, customer, "Still rude");
        assertStatus(HttpStatus.CONFLICT, () -> adminService.suspend(admin, customer, "Still rude"));
        adminService.endSuspension(admin, customer, "Said sorry");
        // A note stays between admins.
        assertEquals(List.of(Type.SUSPENSION_ENDED, Type.ACCOUNT_SUSPENDED, Type.ACCOUNT_WARNING), typesOf(customer));

        List<AuditEntry> log = adminService.getAudit("", null, "USER", customer, null, null, 0).items();
        assertEquals(List.of(AuditAction.END_SUSPENSION, AuditAction.SUSPEND, AuditAction.NOTE, AuditAction.WARN),
                log.stream().map(AuditEntry::action).toList());
        assertTrue(log.getFirst().oldValues().contains("Still rude"));
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Dhaka"));
        assertEquals(1, adminService.getAudit("", AuditAction.NOTE, "USER", customer, today, today, 0).total());
        assertEquals(0, adminService.getAudit("", null, "USER", customer, null, today.minusDays(1), 0).total());
        assertEquals(0, adminService.getAudit("100%", null, "USER", customer, null, null, 0).total());

        for (Long target : List.of(admin, user(UserRole.ADMIN))) {
            assertForbidden(() -> adminService.suspend(admin, target, "No"));
            assertForbidden(() -> adminService.warn(admin, target, "No"));
        }
        assertStatus(HttpStatus.NOT_FOUND, () -> adminService.suspend(admin, -1L, "No"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "UPDATE admin_audit_log SET reason = 'x'", "DELETE FROM admin_audit_log", "TRUNCATE admin_audit_log"})
    void databaseRefusesToChangeTheLog(String sql) {
        adminService.addNote(admin, customer, "First");
        assertTrue(assertThrows(DataAccessException.class, () -> jdbc.update(sql)).getMessage().contains("cannot be changed"));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void actionFailsWhenItCannotBeLogged() {
        try {
            doThrow(new IllegalStateException("log is down"))
                    .when(auditRepository).save(any(), any(), any(), any(), any(), any(), any());
            // Spring wraps what a repository throws.
            assertThrows(DataAccessException.class, () -> adminService.suspend(admin, customer, "Fake posts"));
            assertEquals(1, count("users WHERE id = ? AND suspended_at IS NULL", customer));
            assertEquals(0, count("notifications WHERE user_id = ?", customer));
        } finally {
            jdbc.update("DELETE FROM users WHERE id IN (?, ?)", admin, customer);
        }
    }

    @Test
    void usersAreSearchedFilteredAndCounted() {
        Long worker = onlineWorker();
        workRequestService.cancelByWorker(worker, confirmedLive(worker), WORKER_WHY);
        // The app is already looking for someone else, which would block the next request.
        workRequestService.cancel(customer, workRequestService.getRequests(customer).getFirst().id(), CUSTOMER_WHY);
        Long missed = confirmedLive(onlineWorkerAgain(worker));
        jdbc.update("UPDATE work_requests SET start_at = NOW() - INTERVAL '3 hours', created_at = NOW() - INTERVAL '4 hours' WHERE id = ?", missed);
        workRequestService.reportNoShow(customer, missed);
        jdbc.update("UPDATE users SET bkash_number = '01712345678' WHERE id = ?", worker);

        UserDetails details = adminService.getUser(worker);
        assertEquals(1, details.cancellations());
        assertEquals(1, details.noShows());
        assertEquals("01******678", details.bkashNumber());
        // Reporting the worker is no cancellation of the customer.
        assertEquals(0, adminService.getUser(customer).cancellations());
        for (RecordKind kind : RecordKind.values()) {
            assertEquals(kind == RecordKind.WORK ? 2 : 0, adminService.getRecords(worker, kind, 0).total());
        }

        String email = details.user().email();
        assertEquals(List.of(worker), find(email, UserRole.WORKER, UserStatus.ACTIVE));
        assertEquals(List.of(), find(email, UserRole.CUSTOMER, null));
        assertEquals(List.of(), find(email, null, UserStatus.SUSPENDED));
        assertEquals(List.of(worker), find(details.phone(), null, null));
        assertEquals(List.of(), find("%_%_%", null, null));
        for (String sort : List.of("name", "email", "rating", "joined", "id; DROP TABLE users")) {
            assertEquals(1, adminService.getUsers(email, null, null, sort, true, 0).items().size());
        }
    }

    private List<Long> find(String text, UserRole role, UserStatus status) {
        return adminService.getUsers(text, role, status, "joined", false, 0).items().stream().map(UserRow::id).toList();
    }

    private String newCode() {
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        adminLogin.sendCode(ADMIN_EMAIL);
        verify(emailService, atLeastOnce()).sendAdminCode(eq(ADMIN_EMAIL), code.capture(), anyLong());
        return code.getValue();
    }

    private MockHttpServletRequestBuilder as(Long userId, MockHttpServletRequestBuilder request) {
        return userId == null ? request : request.header("Authorization", "Bearer " + tokenService.createAccessToken(userId));
    }

    private MockHttpServletRequestBuilder reason(String action, String text) {
        return post("/api/admin/users/" + customer + "/" + action)
                .contentType(MediaType.APPLICATION_JSON).content("{\"reason\": \"" + text + "\"}");
    }

    private boolean isListed(Long worker) {
        return marketplaceService.getMarketplace(userRepository.findById(worker).orElseThrow().getFullName())
                .labors().stream().anyMatch(labor -> labor.workerId().equals(worker));
    }

    private Notification latest(Long userId) {
        return notificationService.getLatest(userId).items().getFirst();
    }

    private List<Type> typesOf(Long userId) {
        return notificationService.getLatest(userId).items().stream().map(Notification::type).toList();
    }

    private int count(String from, Object id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + from, Integer.class, id);
    }

    private static void assertForbidden(Executable action) {
        assertStatus(HttpStatus.FORBIDDEN, action);
    }

    private static void assertStatus(HttpStatus expected, Executable action) {
        assertEquals(expected, assertThrows(ApiException.class, action).getStatus());
    }

    private static OffsetDateTime today() {
        // Late enough to be ahead, and never on the next day.
        return OffsetDateTime.now().plusSeconds(5);
    }

    private CreateWorkRequest work(Long worker, OffsetDateTime start, String price) {
        return new CreateWorkRequest(
                worker, null, mason, null, new BigDecimal(price), "Testpur", "House 1", LAT, LNG, start, start.plusHours(4));
    }

    private Long request(Long customerId) {
        return workRequestService.create(customerId, work(null, today(), "800")).id();
    }

    private Long confirmedLive(Long worker) {
        Long id = request(customer);
        workRequestService.runMatching();
        workRequestService.accept(worker, workerService.getHome(worker).request().id());
        workRequestService.confirm(customer, id);
        return id;
    }

    private com.kormobazar.dto.JobResponses.Job job(Long customerId) {
        return jobPostService.create(customerId, new CreateJobRequest(
                mason, "Build a wall", null, 1, new BigDecimal("800"), "Testpur", "House 1", LAT, LNG,
                today(), today().plusHours(4)));
    }

    private GigRequest gig() {
        return new GigRequest(mason, "Walls", null, new BigDecimal("700"), PriceUnit.DAILY, true);
    }

    private Machine machine(Long owner) {
        return machineService.create(owner, drill());
    }

    private SaveMachine drill() {
        Long tools = jdbc.queryForObject("SELECT id FROM categories WHERE name = 'Tools' AND domain = 'MACHINERY'", Long.class);
        return new SaveMachine(tools, "Admin test drill", Condition.GOOD, RentUnit.DAILY, new BigDecimal("500"), null, null,
                "House 7, Road 2, Testpur, Farcity", LAT, LNG, List.of(PHOTO));
    }

    private RentRequest rent() {
        return new RentRequest(OffsetDateTime.now().plusDays(2), 1, false, new BigDecimal("500"), null);
    }

    private Long onlineWorker() {
        return onlineWorkerAgain(worker());
    }

    private Long onlineWorkerAgain(Long worker) {
        workerService.setPresence(worker, new PresenceRequest(true, LAT, LNG));
        return worker;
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
