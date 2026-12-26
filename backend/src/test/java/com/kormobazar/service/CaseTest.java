package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CaseDtos.AddCategory;
import com.kormobazar.dto.CaseDtos.CategoryDomain;
import com.kormobazar.dto.CaseDtos.CategoryRow;
import com.kormobazar.dto.CaseDtos.ContentKind;
import com.kormobazar.dto.CaseDtos.CreateAppeal;
import com.kormobazar.dto.CaseDtos.CreateReport;
import com.kormobazar.dto.CaseDtos.DecideAppeal;
import com.kormobazar.dto.CaseDtos.DecideDispute;
import com.kormobazar.dto.CaseDtos.DecideReport;
import com.kormobazar.dto.CaseDtos.DisputeDecision;
import com.kormobazar.dto.CaseDtos.DisputeDetails;
import com.kormobazar.dto.CaseDtos.EditCategory;
import com.kormobazar.dto.CaseDtos.ReportDecision;
import com.kormobazar.dto.CaseDtos.ReportDetails;
import com.kormobazar.dto.CaseDtos.ReportReason;
import com.kormobazar.dto.CaseDtos.ReportRow;
import com.kormobazar.dto.CaseDtos.ReportTarget;
import com.kormobazar.dto.CreateJobRequest;
import com.kormobazar.dto.CreateWorkRequest;
import com.kormobazar.dto.GigRequest;
import com.kormobazar.dto.GigRequest.PriceUnit;
import com.kormobazar.dto.MachineDtos.Condition;
import com.kormobazar.dto.MachineDtos.Machine;
import com.kormobazar.dto.MachineDtos.RentRequest;
import com.kormobazar.dto.MachineDtos.RentUnit;
import com.kormobazar.dto.MachineDtos.SaveMachine;
import com.kormobazar.dto.NotificationResponses.Notification;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.dto.ReviewDtos.CreateReview;
import com.kormobazar.dto.StartRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.UpdateWorkerRequest;
import com.kormobazar.dto.WorkRequestResponse.Details;
import com.kormobazar.dto.WorkerResponses.WorkItem;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.UserRepository;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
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

/** Reports, disputes, appeals, hidden content and categories on the real database. Everything is rolled back. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class CaseTest {

    /** Nobody else is here. */
    private static final double LAT = -46.0;
    private static final double LNG = -140.0;
    private static final String PHOTO = "data:image/jpeg;base64,/9j/2Q==";

    @Autowired
    private MockMvc mvc;
    @Autowired
    private ReportService reportService;
    @Autowired
    private DisputeService disputeService;
    @Autowired
    private AppealService appealService;
    @Autowired
    private ContentService contentService;
    @Autowired
    private AdminService adminService;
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
    private ReviewService reviewService;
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
    private EntityManager entityManager;
    @MockitoBean
    private ResendEmailService emailService;

    private Long admin;
    private Long customer;
    private Long worker;
    private Long mason;

    @BeforeEach
    void setUp() {
        mason = categoryId("Mason", "LABOR");
        admin = user(UserRole.ADMIN);
        customer = user(UserRole.CUSTOMER);
        worker = worker();
    }

    // Access

    @Test
    void onlyAdminsSeeAndDecideCases() throws Exception {
        for (String path : List.of("reports", "disputes", "appeals", "content/GIG", "categories/all", "counts")) {
            mvc.perform(get("/api/admin/" + path)).andExpect(status().isUnauthorized());
            mvc.perform(as(customer, get("/api/admin/" + path))).andExpect(status().isForbidden());
            mvc.perform(as(worker, get("/api/admin/" + path))).andExpect(status().isForbidden());
            mvc.perform(as(admin, get("/api/admin/" + path))).andExpect(status().isOk());
        }
        for (String path : List.of("reports/1/decide", "reports/1/chat", "disputes/1/decide", "appeals/1/decide",
                "content/GIG/1/hide", "content/GIG/1/show", "categories", "categories/1")) {
            mvc.perform(json(post("/api/admin/" + path), "{}")).andExpect(status().isUnauthorized());
            mvc.perform(as(customer, json(post("/api/admin/" + path), "{}"))).andExpect(status().isForbidden());
            mvc.perform(as(worker, json(post("/api/admin/" + path), "{}"))).andExpect(status().isForbidden());
        }
        // Every decision needs a reason.
        for (String path : List.of("reports/1/decide", "disputes/1/decide", "appeals/1/decide", "content/GIG/1/hide",
                "content/GIG/1/show", "categories", "categories/1")) {
            mvc.perform(as(admin, json(post("/api/admin/" + path), "{\"reason\": \" \"}"))).andExpect(status().isBadRequest());
        }
        mvc.perform(json(post("/api/reports"), "{}")).andExpect(status().isUnauthorized());
        mvc.perform(json(post("/api/work-requests/1/dispute"), "{\"text\": \"x\"}")).andExpect(status().isUnauthorized());
        mvc.perform(json(post("/api/appeals"), "{}")).andExpect(status().isUnauthorized());
    }

    // Reports

    @Test
    void reportNeedsATextForOtherAndAVisibleTarget() throws Exception {
        String body = "{\"target\": \"USER\", \"targetId\": " + worker + ", \"reason\": \"OTHER\"";
        mvc.perform(as(customer, json(post("/api/reports"), body + "}"))).andExpect(status().isBadRequest());
        mvc.perform(as(customer, json(post("/api/reports"), body + ", \"note\": \"Asks for money first\"}")))
                .andExpect(status().isCreated());
        assertStatus(HttpStatus.CONFLICT, () -> report(customer, ReportTarget.USER, worker));
        assertStatus(HttpStatus.BAD_REQUEST, () -> report(worker, ReportTarget.USER, worker));

        // Customers cannot see job posts, a paused gig is not public, and customers have no public profile.
        Long job = job(user(UserRole.CUSTOMER));
        assertStatus(HttpStatus.NOT_FOUND, () -> report(customer, ReportTarget.JOB_POST, job));
        // Only who applied can report a job post.
        assertStatus(HttpStatus.NOT_FOUND, () -> report(worker, ReportTarget.JOB_POST, job));
        jdbc.update("INSERT INTO job_applications (job_post_id, worker_id) VALUES (?, ?)", job, worker);
        report(worker, ReportTarget.JOB_POST, job);
        Long paused = workerService.createGig(worker, gig(false)).id();
        assertStatus(HttpStatus.NOT_FOUND, () -> report(customer, ReportTarget.GIG, paused));
        assertStatus(HttpStatus.NOT_FOUND, () -> report(worker, ReportTarget.USER, customer));
        Long booking = confirmed();
        assertStatus(HttpStatus.NOT_FOUND, () -> report(user(UserRole.CUSTOMER), ReportTarget.CHAT, booking));
    }

    @Test
    void onlySomeReportsADay() {
        for (int i = 0; i < ReportService.MAX_PER_DAY; i++) {
            report(customer, ReportTarget.USER, worker());
        }
        assertStatus(HttpStatus.TOO_MANY_REQUESTS, () -> report(customer, ReportTarget.USER, worker));
    }

    @Test
    void reportKeepsTheContentAndOneDecisionClosesAllOfThem() {
        Long gig = workerService.createGig(worker, gig(true)).id();
        Long second = user(UserRole.CUSTOMER);
        report(customer, ReportTarget.GIG, gig);
        report(second, ReportTarget.GIG, gig);
        workerService.updateGig(worker, gig, new GigRequest(mason, "Harmless", null, BigDecimal.TEN, PriceUnit.DAILY, true));

        List<ReportRow> open = reportService.getReports(true, ReportTarget.GIG, 0).items().stream()
                .filter(row -> row.targetId().equals(gig)).toList();
        assertEquals(List.of(customer, second), open.stream().map(row -> row.reporter().id()).toList());
        assertEquals(2, open.getFirst().sameTarget());
        Long id = open.getFirst().id();
        ReportDetails details = reportService.getReport(id);
        assertTrue(details.snapshot().contains("Walls"));
        assertEquals(false, details.targetHidden());
        assertEquals(1, details.others().size());

        ReportDetails closed = decide(id, ReportDecision.HIDE);
        assertEquals("HIDDEN", closed.report().status());
        assertEquals(true, closed.targetHidden());
        for (Long reporter : List.of(customer, second)) {
            assertEquals(Type.REPORT_CLOSED, latest(reporter).type());
            assertFalse(latest(reporter).subject().contains("Because"));
        }
        assertEquals(Type.CONTENT_HIDDEN, latest(worker).type());
        assertEquals("Harmless: Because", latest(worker).subject());
        assertEquals("Because", workerService.getGigs(worker).getFirst().hiddenReason());
        assertStatus(HttpStatus.CONFLICT, () -> decide(id, ReportDecision.DISMISS));
        assertEquals(1, audits("CLOSE_REPORT", id));
        assertEquals(1, audits("HIDE_CONTENT", gig));
        // The case is closed, so it can be reported again once it is visible.
        contentService.show(admin, ContentKind.GIG, gig, "Fixed");
        assertEquals(Type.CONTENT_SHOWN, latest(worker).type());
        assertDoesNotThrow(() -> report(customer, ReportTarget.GIG, gig));
    }

    @Test
    void reportCanWarnOrSuspendAndIsDismissedQuietly() {
        report(customer, ReportTarget.USER, worker);
        int before = notificationService.getLatest(worker).items().size();
        Long first = openReport(worker);
        assertStatus(HttpStatus.BAD_REQUEST, () -> decide(first, ReportDecision.HIDE));
        // The test has one transaction, so what the refused decision wrote is still there. Outside it is rolled back.
        jdbc.update("UPDATE reports SET status = 'OPEN' WHERE id = ?", first);
        decide(first, ReportDecision.DISMISS);
        assertEquals(before, notificationService.getLatest(worker).items().size());

        report(customer, ReportTarget.USER, worker);
        decide(openReport(worker), ReportDecision.WARN);
        assertEquals(Type.ACCOUNT_WARNING, latest(worker).type());
        report(customer, ReportTarget.USER, worker);
        decide(openReport(worker), ReportDecision.SUSPEND);
        assertEquals(Type.ACCOUNT_SUSPENDED, latest(worker).type());
        assertEquals(1, audits("WARN", worker));
        assertEquals(1, audits("SUSPEND", worker));
    }

    @Test
    void chatIsReadOnPurposeAndOnlyUpToTheReport() throws Exception {
        Long booking = confirmed();
        chatService.send(worker, booking, "Pay me 5000 first");
        report(customer, ReportTarget.CHAT, booking);
        chatService.send(worker, booking, "Sent later");
        Long id = openReport(worker);
        assertNull(reportService.getReport(id).snapshot());
        assertEquals(0, audits("READ_CHAT", id));
        mvc.perform(as(admin, post("/api/admin/reports/" + id + "/chat"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.messages.length()").value(1))
                .andExpect(jsonPath("$.messages[0].text").value("Pay me 5000 first"));
        assertEquals(1, audits("READ_CHAT", id));
    }

    @Test
    void copyOfADeletedAccountStaysUntilTheCaseIsClosed() {
        Long gig = workerService.createGig(worker, gig(true)).id();
        report(customer, ReportTarget.GIG, gig);
        Long id = openReport(worker);
        accountService.delete(worker);
        assertTrue(reportService.getReport(id).snapshot().contains("Walls"));
        assertNull(reportService.getReport(id).targetHidden());
        decide(id, ReportDecision.DISMISS);
        assertNull(reportService.getReport(id).snapshot());

        // A reporter who leaves is no longer named.
        report(customer, ReportTarget.USER, worker());
        Long other = jdbc.queryForObject("SELECT MAX(id) FROM reports", Long.class);
        accountService.delete(customer);
        assertNull(reportService.getReport(other).report().reporter());
        assertNotNull(reportService.getReport(other).snapshot());
        decide(other, ReportDecision.DISMISS);
        assertNull(reportService.getReport(other).snapshot());
    }

    // Hidden content

    @Test
    void hiddenGigIsNowhereForCustomers() {
        Long gig = workerService.createGig(worker, gig(true)).id();
        String username = userRepository.findById(worker).orElseThrow().getUsername();
        assertEquals(1, marketplaceService.getWorkerProfile(username).gigs().size());
        assertTrue(isGigListed(gig));
        contentService.hide(admin, ContentKind.GIG, gig, "Wrong price");
        assertEquals(0, marketplaceService.getWorkerProfile(username).gigs().size());
        assertFalse(isGigListed(gig));
        assertEquals(0, workerService.getOverview(worker).activeGigs());
        assertStatus(HttpStatus.CONFLICT, () -> contentService.hide(admin, ContentKind.GIG, gig, "Again"));
        assertStatus(HttpStatus.NOT_FOUND, () -> contentService.hide(admin, ContentKind.GIG, -1L, "Nothing"));
        // The worker cannot get around it by editing.
        workerService.updateGig(worker, gig, gig(true));
        assertFalse(isGigListed(gig));
        contentService.show(admin, ContentKind.GIG, gig, "Fine now");
        assertTrue(isGigListed(gig));
    }

    @Test
    void openPostShowsThePhotoOfItsCustomer() {
        jdbc.update("UPDATE users SET profile_image_url = ? WHERE id = ?", PHOTO, customer);
        Long job = job(customer);
        assertEquals(PHOTO, workerService.getJobs(worker, null, false, 0).items().stream()
                .filter(item -> item.id().equals(job)).findFirst().orElseThrow().customerImageUrl());
        assertEquals(PHOTO, workerService.getJobMap(worker, LAT, LNG).jobs().stream()
                .filter(item -> item.job().id().equals(job)).findFirst().orElseThrow().job().customerImageUrl());
    }

    @Test
    void hiddenPostTakesNobodyNew() {
        Long job = job(customer);
        workerService.apply(worker, job);
        Long application = jobPostService.getJob(customer, job).applicants().getFirst().applicationId();
        contentService.hide(admin, ContentKind.JOB_POST, job, "Not real work");
        assertTrue(workerService.getJobs(worker, null, false, 0).items().stream().noneMatch(item -> item.id().equals(job)));
        assertTrue(workerService.getJobMap(worker, LAT, LNG).jobs().stream().noneMatch(item -> item.job().id().equals(job)));
        assertStatus(HttpStatus.CONFLICT, () -> workerService.apply(worker(), job));
        assertStatus(HttpStatus.FORBIDDEN, () -> jobPostService.accept(customer, job, application));
        assertEquals("Not real work", jobPostService.getJob(customer, job).job().hiddenReason());
        contentService.show(admin, ContentKind.JOB_POST, job, "It is real");
        jobPostService.accept(customer, job, application);
    }

    @Test
    void hiddenMachineIsNotRented() {
        Machine machine = machine(worker);
        Long asked = machineService.rent(customer, machine.id(), rent()).id();
        contentService.hide(admin, ContentKind.MACHINE, machine.id(), "Stolen photo");
        assertTrue(machineService.search(null, "case test drill", null, 0).items().isEmpty());
        assertStatus(HttpStatus.NOT_FOUND, () -> machineService.get(customer, machine.id()));
        assertStatus(HttpStatus.NOT_FOUND, () -> machineService.rent(user(UserRole.CUSTOMER), machine.id(), rent()));
        assertStatus(HttpStatus.FORBIDDEN, () -> machineService.accept(worker, asked));
        assertEquals("Stolen photo", machineService.getOwn(worker).machines().getFirst().hiddenReason());
        contentService.show(admin, ContentKind.MACHINE, machine.id(), "Own photo");
        assertNull(machineService.get(customer, machine.id()).hiddenReason());
        machineService.accept(worker, asked);
    }

    @Test
    void hiddenReviewDoesNotCount() {
        Long booking = confirmed();
        workRequestService.complete(worker, UserRole.WORKER, booking);
        workRequestService.complete(customer, UserRole.CUSTOMER, booking);
        reviewService.create(customer, new CreateReview(booking, 1, "Bad words"));
        String username = userRepository.findById(worker).orElseThrow().getUsername();
        Long review = marketplaceService.getWorkerProfile(username).reviews().getFirst().id();
        contentService.hide(admin, ContentKind.REVIEW, review, "Insult");
        assertEquals(0, marketplaceService.getWorkerProfile(username).totalReviews());
        assertEquals(0, adminService.getUser(worker).reviews());
        assertNull(adminService.getUser(worker).user().rating());
        assertEquals("1 of 5 stars: Insult", latest(customer).subject());
        // Rated is rated, the customer is not asked again.
        assertTrue(reviewService.getPending(customer).isEmpty());
    }

    // Disputes

    @Test
    void disputeStopsEverythingElse() {
        Long id = confirmed();
        assertNull(customerView(id).help());
        assertStatus(HttpStatus.CONFLICT, () -> disputeService.say(worker, id, "Nobody has refused yet"));
        refused(id, 0);
        assertEquals("ASK", customerView(id).help());
        assertEquals("ASK", workerView(id).help());
        assertStatus(HttpStatus.CONFLICT, () -> disputeService.say(user(UserRole.CUSTOMER), id, "Not mine"));

        // Said done again, so the timer would end it soon.
        workRequestService.complete(worker, UserRole.WORKER, id);
        jdbc.update("UPDATE work_requests SET completion_submitted_at = NOW() - INTERVAL '3 days' WHERE id = ?", id);
        disputeService.say(worker, id, "I finished the wall");
        assertEquals("WAITING", workerView(id).help());
        assertEquals("ANSWER", customerView(id).help());
        assertEquals(Type.DISPUTE_OPENED, latest(customer).type());
        workRequestService.completeUnanswered();
        assertEquals("CONFIRMED", customerView(id).status());
        assertTrue(reviewService.getPending(customer).isEmpty());

        CancelRequest why = new CancelRequest(CancelRequest.Reason.OTHER, "x");
        for (Executable action : List.<Executable>of(
                () -> workRequestService.complete(customer, UserRole.CUSTOMER, id),
                () -> workRequestService.complete(worker, UserRole.WORKER, id),
                () -> workRequestService.rejectCompletion(customer, UserRole.CUSTOMER, id),
                () -> workRequestService.cancel(customer, id, why),
                () -> workRequestService.cancelByWorker(worker, id, why),
                () -> workRequestService.reportNoShow(customer, id),
                () -> workRequestService.start(worker, id, new StartRequest(LAT, LNG)),
                () -> accountService.delete(customer),
                () -> disputeService.say(worker, id, "Once more"))) {
            assertStatus(HttpStatus.CONFLICT, action);
        }
        disputeService.say(customer, id, "Half of it is missing");
        assertEquals("WAITING", customerView(id).help());
        assertStatus(HttpStatus.CONFLICT, () -> disputeService.say(customer, id, "Again"));

        DisputeDetails details = disputeService.getDispute(disputeOf(id));
        assertEquals("I finished the wall", details.workerStatement());
        assertEquals("Half of it is missing", details.customerStatement());
        assertTrue(details.dispute().openedByWorker());
        assertTrue(disputeService.getDisputes(true, 0).total() > 0);
    }

    @Test
    void chatOfADisputeIsReadOnPurpose() throws Exception {
        Long id = refused(confirmed(), 0);
        chatService.send(worker, id, "The wall is done");
        open(id, worker);
        String path = "/api/admin/disputes/" + disputeOf(id) + "/chat";
        mvc.perform(as(customer, post(path))).andExpect(status().isForbidden());
        assertEquals(0, audits("READ_CHAT", disputeOf(id)));
        mvc.perform(as(admin, post(path))).andExpect(status().isOk())
                .andExpect(jsonPath("$.messages[0].text").value("The wall is done"));
        assertEquals(1, audits("READ_CHAT", disputeOf(id)));
        mvc.perform(as(admin, post("/api/admin/disputes/0/chat"))).andExpect(status().isNotFound());
    }

    @Test
    void completedDisputeChargesExtraTimeOnlyWhenTheAdminSaysSo() {
        Long without = refused(confirmed(), 60);
        advance(without);
        settle(without, DisputeDecision.COMPLETE);
        assertEquals("COMPLETED", customerView(without).status());
        assertEquals(0, customerView(without).bill().extraMinutes());
        // The whole advance is part of the price of 800.
        assertMoney("500", worker);
        assertMoney("0", customer);
        assertEquals(1, reviewService.getPending(customer).size());

        Long other = worker();
        Long with = refused(confirmed(other), 60, other);
        DisputeDetails open = open(with, other);
        assertTrue(open.extraMinutes() > 0);
        assertTrue(open.submittedByWorker());
        decideDispute(with, DisputeDecision.COMPLETE_WITH_EXTRA);
        assertEquals(open.extraMinutes(), customerView(with).bill().extraMinutes());
        assertEquals(0, open.extraAmount().compareTo(customerView(with).bill().extraAmount()));
        assertEquals("COMPLETED_WITH_EXTRA", disputeService.getDispute(disputeOf(with)).dispute().status());
    }

    @Test
    void cancelledDisputeCountsForTheSideAtFault() {
        Long byCustomer = refused(confirmed(), 0);
        advance(byCustomer);
        settle(byCustomer, DisputeDecision.CUSTOMER_FAULT);
        assertEquals("CANCELLED", customerView(byCustomer).status());
        assertEquals("ADMIN", customerView(byCustomer).cancelledBy());
        assertMoney("200", worker);
        assertMoney("200", customer);
        assertEquals(1, adminService.getUser(customer).cancellations());
        assertEquals(0, adminService.getUser(worker).cancellations());

        Long other = worker();
        Long byWorker = refused(confirmed(other), 0, other);
        advance(byWorker);
        open(byWorker, other);
        decideDispute(byWorker, DisputeDecision.WORKER_FAULT);
        assertMoney("0", other);
        assertMoney("700", customer);
        assertEquals(1, adminService.getUser(other).cancellations());
        assertEquals(1, adminService.getUser(customer).cancellations());
        assertEquals(0, count("work_requests WHERE replaces_id = ?", byWorker));
        assertEquals(0, count("worker_reservations WHERE status <> 'RELEASED' AND request_id = ?", byWorker));
    }

    @Test
    void disputeIsDecidedOnce() {
        Long id = refused(confirmed(), 0);
        open(id, worker);
        assertStatus(HttpStatus.BAD_REQUEST, () -> decideDispute(id, DisputeDecision.COMPLETE_WITH_EXTRA));
        decideDispute(id, DisputeDecision.COMPLETE);
        for (Long side : List.of(customer, worker)) {
            assertEquals(Type.DISPUTE_DECIDED, latest(side).type());
            assertEquals("Because", latest(side).subject());
        }
        assertStatus(HttpStatus.CONFLICT, () -> decideDispute(id, DisputeDecision.WORKER_FAULT));
        assertEquals(1, audits("DECIDE_DISPUTE", disputeOf(id)));
        assertNull(customerView(id).help());
    }

    // Appeals

    @Test
    void acceptedAppealOfAWorkerNoLongerCounts() {
        Long id = noShow();
        assertEquals(1, adminService.getUser(worker).noShows());
        assertTrue(appealService.getMine(worker, id, null).canAppeal());
        assertStatus(HttpStatus.NOT_FOUND, () -> appealService.getMine(customer, id, null));
        CreateAppeal appeal = new CreateAppeal(id, null, "The gate was locked");
        assertStatus(HttpStatus.NOT_FOUND, () -> appealService.create(customer, appeal));
        assertEquals("OPEN", appealService.create(worker, appeal).status());
        assertStatus(HttpStatus.CONFLICT, () -> appealService.create(worker, appeal));

        Long appealId = jdbc.queryForObject("SELECT id FROM no_show_appeals WHERE request_id = ?", Long.class, id);
        assertEquals("ACCEPTED", appealService.decide(admin, appealId, new DecideAppeal(true, "Photo is clear")).status());
        assertEquals(0, adminService.getUser(worker).noShows());
        assertEquals(Type.APPEAL_ACCEPTED, latest(worker).type());
        // Still cancelled, and it does not become a cancellation of the customer.
        assertEquals("NO_SHOW", customerView(id).cancelledBy());
        assertEquals(0, adminService.getUser(customer).cancellations());
        assertStatus(HttpStatus.CONFLICT, () -> appealService.decide(admin, appealId, new DecideAppeal(false, "No")));
        assertEquals(1, audits("DECIDE_APPEAL", appealId));
    }

    @Test
    void lateAppealIsRefusedAndARejectedOneStillCounts() {
        Long id = noShow();
        jdbc.update("UPDATE work_request_history SET created_at = NOW() - INTERVAL '8 days' WHERE request_id = ?", id);
        CreateAppeal appeal = new CreateAppeal(id, null, "I was ill");
        assertFalse(appealService.getMine(worker, id, null).canAppeal());
        assertStatus(HttpStatus.CONFLICT, () -> appealService.create(worker, appeal));
        jdbc.update("UPDATE work_request_history SET created_at = NOW() - INTERVAL '6 days' WHERE request_id = ?", id);
        appealService.create(worker, appeal);
        Long appealId = jdbc.queryForObject("SELECT id FROM no_show_appeals WHERE request_id = ?", Long.class, id);
        appealService.decide(admin, appealId, new DecideAppeal(false, "No proof"));
        assertEquals("No proof", appealService.getMine(worker, id, null).decisionReason());
        assertEquals(1, adminService.getUser(worker).noShows());
    }

    @Test
    void acceptedAppealOfAnOwnerGivesTheRadiusBack() {
        Machine machine = machine(worker);
        Long rental = machineService.rent(customer, machine.id(), rent()).id();
        machineService.accept(worker, rental);
        machineService.confirmPaid(rental, customer);
        jdbc.update("""
                UPDATE machine_rentals SET start_at = NOW() - INTERVAL '2 days', end_at = NOW() + INTERVAL '1 day' WHERE id = ?
                """, rental);
        int before = machineService.getOwn(worker).radiusKm();
        machineService.reportNoShow(customer, rental);
        assertEquals(before - 1, machineService.getOwn(worker).radiusKm());
        appealService.create(worker, new CreateAppeal(null, rental, "I waited there"));
        Long appealId = jdbc.queryForObject("SELECT id FROM no_show_appeals WHERE rental_id = ?", Long.class, rental);
        appealService.decide(admin, appealId, new DecideAppeal(true, "Right"));
        assertEquals(before, machineService.getOwn(worker).radiusKm());
        assertEquals(-rental, latest(worker).linkId());
        assertEquals(0, adminService.getUser(worker).noShows());
    }

    // Categories

    @Test
    void switchedOffCategoryTakesNothingNewAndOldThingsStay() {
        Long tools = categoryId("Tools", "MACHINERY");
        Long gig = workerService.createGig(worker, gig(true)).id();
        Long job = job(customer);
        Machine machine = machine(worker);
        Long electrician = categoryId("Electrician", "LABOR");
        contentService.editCategory(admin, mason, new EditCategory("Mason", "রাজমিস্ত্রি", false, "Not now"));
        contentService.editCategory(admin, tools, new EditCategory("Tools", "হাতিয়ার", false, "Not now"));

        assertFalse(isGigListed(gig));
        assertStatus(HttpStatus.BAD_REQUEST, () -> workerService.createGig(worker, gig(true)));
        assertStatus(HttpStatus.BAD_REQUEST, () -> job(customer));
        assertStatus(HttpStatus.BAD_REQUEST, () -> machine(worker));
        // The running post goes on, and the machine can still be rented and changed.
        workerService.apply(worker, job);
        machineService.rent(customer, machine.id(), rent());
        workerService.updateGig(worker, gig, gig(false));

        // Saving the profile does not lose the kind of work that is switched off.
        assertTrue(workerService.getAccount(worker).skillIds().isEmpty());
        saveWorker(worker, electrician);
        contentService.editCategory(admin, mason, new EditCategory("Mason", "রাজমিস্ত্রি", true, "Again"));
        assertEquals(Set.of(mason, electrician), Set.copyOf(workerService.getAccount(worker).skillIds()));
        assertEquals(2, audits("EDIT_CATEGORY", mason));
    }

    @Test
    void renamedCategoryKeepsItsIconAndDoesNotComeBackAtTheNextStart() {
        contentService.editCategory(admin, mason, new EditCategory("Bricklayer", "ইটের মিস্ত্রি", true, "Better word"));
        Long crane = jdbc.queryForObject("""
                INSERT INTO categories (name, domain, is_active) VALUES ('Crane', 'MACHINERY', TRUE)
                ON CONFLICT (name, domain) DO UPDATE SET is_active = TRUE RETURNING id
                """, Long.class);
        // What the next start runs.
        jdbc.execute((java.sql.Connection connection) -> {
            for (String file : List.of("007_worker_live_work", "019_machine_rental", "027_category_icon")) {
                ResourceDatabasePopulator migration = new ResourceDatabasePopulator(new ClassPathResource("migrations/" + file + ".sql"));
                migration.setSqlScriptEncoding("UTF-8");
                migration.populate(connection);
            }
            return null;
        });
        assertEquals(0, count("categories WHERE name = ? AND domain = 'LABOR'", "Mason"));
        assertEquals(1, count("categories WHERE id = ? AND is_active", crane));
        var category = dashboardService.getDashboard(customer).categories().stream()
                .filter(row -> row.id().equals(mason)).findFirst().orElseThrow();
        assertEquals("Bricklayer", category.name());
        assertEquals("Mason", category.icon());
    }

    @Test
    void categoryIsAddedOnce() {
        String name = "Welder " + UUID.randomUUID();
        contentService.addCategory(admin, new AddCategory(CategoryDomain.LABOR, name, "ওয়েল্ডার", "Many asked"));
        assertStatus(HttpStatus.CONFLICT, () -> contentService.addCategory(
                admin, new AddCategory(CategoryDomain.LABOR, name, "ওয়েল্ডার", "Again")));
        assertStatus(HttpStatus.CONFLICT, () -> contentService.editCategory(
                admin, mason, new EditCategory(name.toUpperCase(), "x", true, "Same name")));
        CategoryRow added = contentService.getCategories().stream().filter(row -> row.name().equals(name)).findFirst().orElseThrow();
        assertTrue(added.active());
        assertEquals(1, audits("ADD_CATEGORY", added.id()));
        saveWorker(worker, added.id());
    }

    // Helpers

    private void report(Long reporter, ReportTarget target, Long id) {
        reportService.report(reporter, new CreateReport(target, id, ReportReason.FRAUD, null));
    }

    private Long openReport(Long reported) {
        return jdbc.queryForObject("SELECT id FROM reports WHERE reported_id = ? AND status = 'OPEN'", Long.class, reported);
    }

    private ReportDetails decide(Long id, ReportDecision decision) {
        return reportService.decide(admin, id, new DecideReport(decision, "Because"));
    }

    private Long confirmed() {
        return confirmed(worker);
    }

    /** Work that has started already, so both sides can say that it is done. */
    private Long confirmed(Long by) {
        // The booked time of finished test work would be in the way.
        Long id = workRequestService.create(customer, new CreateWorkRequest(
                by, null, mason, null, new BigDecimal("900"), "Testpur", "House 1", LAT, LNG,
                OffsetDateTime.now().plusSeconds(5), OffsetDateTime.now().plusSeconds(5).plusHours(4))).id();
        workRequestService.acceptBooking(by, id);
        jdbc.update("UPDATE work_requests SET offer_amount = 800, start_at = NOW() - INTERVAL '4 hours', end_at = NOW() WHERE id = ?", id);
        return id;
    }

    private Long refused(Long id, int minutesOver) {
        return refused(id, minutesOver, worker);
    }

    private Long refused(Long id, int minutesOver, Long by) {
        if (minutesOver > 0) {
            jdbc.update("UPDATE work_requests SET work_started_at = NOW() - make_interval(mins => ?) WHERE id = ?", 240 + minutesOver, id);
        }
        workRequestService.complete(by, UserRole.WORKER, id);
        workRequestService.rejectCompletion(customer, UserRole.CUSTOMER, id);
        return id;
    }

    private DisputeDetails open(Long id, Long by) {
        disputeService.say(by, id, "It is done");
        return disputeService.getDispute(disputeOf(id));
    }

    private void settle(Long id, DisputeDecision decision) {
        open(id, worker);
        decideDispute(id, decision);
    }

    private void decideDispute(Long id, DisputeDecision decision) {
        disputeService.decide(admin, disputeOf(id), new DecideDispute(decision, "Because"));
    }

    private Long disputeOf(Long requestId) {
        return jdbc.queryForObject("SELECT id FROM disputes WHERE request_id = ?", Long.class, requestId);
    }

    private void advance(Long id) {
        jdbc.update("INSERT INTO advance_payments (request_id, payer_id, tran_id, amount, status) VALUES (?, ?, ?, 500, 'PAID')",
                id, customer, "case-" + UUID.randomUUID().toString().substring(0, 20));
    }

    private Long noShow() {
        Long id = confirmed();
        jdbc.update("UPDATE work_requests SET created_at = NOW() - INTERVAL '5 hours' WHERE id = ?", id);
        workRequestService.reportNoShow(customer, id);
        return id;
    }

    private Details customerView(Long id) {
        return workRequestService.getRequests(customer).stream().filter(row -> row.id().equals(id)).findFirst().orElseThrow();
    }

    private WorkItem workerView(Long id) {
        return workerService.getWork(worker).requests().stream().filter(row -> row.id().equals(id)).findFirst().orElseThrow();
    }

    private boolean isGigListed(Long gig) {
        return dashboardService.getGigs(customer, null, 0).items().stream().anyMatch(card -> card.id().equals(gig));
    }

    private void assertMoney(String expected, Long userId) {
        assertEquals(0, new BigDecimal(expected).compareTo(jdbc.queryForObject(
                "SELECT COALESCE(SUM(amount), 0) FROM payouts WHERE user_id = ?", BigDecimal.class, userId)));
    }

    private int audits(String action, Long target) {
        return count("admin_audit_log WHERE action = '" + action + "' AND target_id = ?", target);
    }

    private int count(String from, Object id) {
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

    private GigRequest gig(boolean active) {
        return new GigRequest(mason, "Walls", null, new BigDecimal("700"), PriceUnit.DAILY, active);
    }

    private Long job(Long customerId) {
        return jobPostService.create(customerId, new CreateJobRequest(
                mason, "Build a wall", null, 1, new BigDecimal("800"), "Testpur", "House 1", LAT, LNG,
                OffsetDateTime.now().plusSeconds(5), OffsetDateTime.now().plusHours(4))).id();
    }

    private Machine machine(Long owner) {
        return machineService.create(owner, new SaveMachine(categoryId("Tools", "MACHINERY"), "Case test drill", Condition.GOOD,
                RentUnit.DAILY, new BigDecimal("500"), null, null, "House 7, Road 2, Testpur, Farcity", LAT, LNG, List.of(PHOTO)));
    }

    private static RentRequest rent() {
        return new RentRequest(OffsetDateTime.now().plusDays(2), 1, false, new BigDecimal("500"), null);
    }

    private Long worker() {
        Long id = user(UserRole.WORKER);
        saveWorker(id, mason);
        return id;
    }

    private void saveWorker(Long id, Long skill) {
        workerService.updateAccount(id, new UpdateWorkerRequest(
                new UpdateProfileRequest("Case Worker", "0" + (long) (Math.random() * 1e12), null, null),
                Set.of(skill), new BigDecimal("800"), 2, 10));
        entityManager.flush();
    }

    private Long user(UserRole role) {
        String unique = UUID.randomUUID().toString();
        User user = new User();
        user.setFullName("Case User");
        user.setUsername(unique);
        user.setEmail(unique + "@test.invalid");
        user.setPasswordHash("x");
        user.setRole(role);
        user.setPhone("test-" + unique.substring(0, 8));
        Long id = userRepository.saveAndFlush(user).getId();
        jdbc.update("UPDATE users SET location = ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography WHERE id = ?", LNG, LAT, id);
        return id;
    }

    private Long categoryId(String name, String domain) {
        return jdbc.queryForObject("SELECT id FROM categories WHERE name = ? AND domain = ?", Long.class, name, domain);
    }
}
