package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.kormobazar.dto.Bill;
import com.kormobazar.dto.ChatResponses.Message;
import com.kormobazar.dto.BookDaysRequest;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CreateJobRequest;
import com.kormobazar.dto.CreateWorkRequest;
import com.kormobazar.dto.GigRequest;
import com.kormobazar.dto.GigRequest.PriceUnit;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.dto.PresenceRequest;
import com.kormobazar.dto.PushDtos.Subscribe;
import com.kormobazar.dto.ReviewDtos.CreateReview;
import com.kormobazar.dto.StartRequest;
import jakarta.persistence.EntityManager;
import com.kormobazar.dto.SignupRequest;
import com.kormobazar.dto.UpdateProfileRequest;
import com.kormobazar.dto.UpdateWorkerRequest;
import com.kormobazar.dto.WorkRequestResponse;
import com.kormobazar.dto.WorkRequestResponse.Details;
import com.kormobazar.dto.WorkerResponses.BookingDetails;
import com.kormobazar.dto.WorkerResponses.Gig;
import com.kormobazar.dto.WorkerResponses.Home;
import com.kormobazar.dto.WorkerResponses.JobMap;
import com.kormobazar.dto.WorkerResponses.MapJob;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.AccountRepository;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.repository.WorkRequestRepository;
import com.kormobazar.service.PaymentService.Result;
import com.kormobazar.service.SslCommerzClient.Verified;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

/** Runs the matching SQL against the real database. Every test is rolled back. */
@SpringBootTest
@Transactional
class WorkRequestFlowTest {

    // Far from Bangladesh, so real workers in a shared database never match.
    private static final double LAT = -45.0;
    private static final double LNG = -140.0;
    private static final double KM_IN_LAT = 1 / 111.2;
    private static final StartRequest AT_WORK = new StartRequest(LAT, LNG);
    private static final CancelRequest CUSTOMER_WHY = new CancelRequest(CancelRequest.Reason.CHANGED_PLAN, null);
    private static final CancelRequest WORKER_WHY = new CancelRequest(CancelRequest.Reason.TOO_FAR, null);

    @Autowired
    private WorkRequestService workRequestService;
    @Autowired
    private WorkerLocationService workerLocationService;
    @Autowired
    private WorkerService workerService;
    @Autowired
    private JobPostService jobPostService;
    @Autowired
    private NotificationService notificationService;
    @Autowired
    private MarketplaceService marketplaceService;
    @Autowired
    private PaymentService paymentService;
    @MockitoBean
    private SslCommerzClient gateway;
    @Autowired
    private ChatService chatService;
    @Autowired
    private ProfileService profileService;
    @Autowired
    private EntityManager entityManager;
    @Autowired
    private AccountService accountService;
    @Autowired
    private ReviewService reviewService;
    @Autowired
    private PushService pushService;
    @Autowired
    private CustomerDashboardService dashboardService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private WorkRequestRepository workRequestRepository;
    @Autowired
    private AuthService authService;
    @Autowired
    private TokenService tokenService;
    @Autowired
    private PasswordHasher passwordHasher;
    // Tests must never send a real email.
    @MockitoBean
    private ResendEmailService emailService;
    @Autowired
    private JdbcTemplate jdbc;

    private Long mason;
    private Long plumber;
    private Long customer;

    @BeforeEach
    void setUp() {
        mason = categoryId("Mason");
        plumber = categoryId("Plumber");
        customer = user(UserRole.CUSTOMER);
    }

    @Test
    void onlyNearbyOnlineWorkersWithTheSkillAreAsked() {
        Long near = onlineWorker(mason, 2, 10);
        Long wrongSkill = onlineWorker(plumber, 1, 10);
        Long beyondOwnRadius = onlineWorker(mason, 8, 5);
        Long offline = onlineWorker(mason, 1, 10);
        workerService.setPresence(offline, new PresenceRequest(false, null, null));
        Long appClosed = onlineWorker(mason, 1, 10);
        jdbc.update("UPDATE worker_profiles SET last_seen_at = NOW() - INTERVAL '10 minutes' WHERE user_id = ?", appClosed);

        request(customer, 1, 5);
        workRequestService.runMatching();

        assertEquals(2.0, workerService.getHome(near).request().distanceKm(), 0.1);
        for (Long other : new Long[] {wrongSkill, beyondOwnRadius, offline}) {
            assertNull(workerService.getHome(other).request());
        }
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM work_request_dispatches WHERE worker_id IN (?, ?)", Integer.class, near, appClosed));
    }

    @Test
    void workersAreAskedInBatchesAndLowRatedOnesLast() {
        Long lowRated = onlineWorker(mason, 0.5, 20);
        rate(lowRated, 2);
        Long wellRated = onlineWorker(mason, 4, 20);
        rate(wellRated, 5);
        List<Long> unrated = List.of(1, 2, 3).stream().map(km -> onlineWorker(mason, km, 20)).toList();
        // A posted service is not enough, the work has to be in the profile.
        Long serviceOnly = onlineWorker(plumber, 1, 20);
        workerService.createGig(serviceOnly, gig(mason, true));
        request(customer, 1, 5);

        workRequestService.runMatching();
        unrated.forEach(worker -> assertNotNull(workerService.getHome(worker).request()));
        assertNull(workerService.getHome(wellRated).request());
        assertNull(workerService.getHome(lowRated).request());

        // Nobody answers in time. The low rated worker is nearest, but still has to wait.
        endResponseTime();
        assertNotNull(workerService.getHome(wellRated).request());
        assertNull(workerService.getHome(lowRated).request());

        endResponseTime();
        assertNotNull(workerService.getHome(lowRated).request());
        assertNull(workerService.getHome(serviceOnly).request());
    }

    @Test
    void jobsCancellationsAndPriceDecideBetweenWorkersNearby() {
        Long nearest = onlineWorker(mason, 1.9, 20);
        Long plain = onlineWorker(mason, 2, 20);
        Long experienced = onlineWorker(mason, 2.2, 20);
        Long unreliable = onlineWorker(mason, 1.8, 20);
        Long expensive = onlineWorker(mason, 1.8, 20);
        pastWork(experienced, "COMPLETED", 10);
        pastWork(unreliable, "CANCELLED", 3);
        jdbc.update("UPDATE worker_profiles SET expected_daily_wage = 3000 WHERE user_id = ?", expensive);
        request(customer, 1, 5);

        workRequestService.runMatching();
        for (Long asked : List.of(experienced, nearest, plain)) {
            assertNotNull(workerService.getHome(asked).request());
        }
        assertNull(workerService.getHome(unreliable).request());
        assertNull(workerService.getHome(expensive).request());
        endResponseTime();
        assertNotNull(workerService.getHome(unreliable).request());
        assertNotNull(workerService.getHome(expensive).request());
    }

    @Test
    void cancellingSavesTheReason() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = confirmedLive(worker);
        assertStatus(HttpStatus.BAD_REQUEST, () -> workRequestService.cancel(customer, id, WORKER_WHY));
        assertEquals(false, new CancelRequest(CancelRequest.Reason.OTHER, " ").isNoteGiven());
        // The refused try is not rolled back inside this test, so it goes on with a new booking.
        Long next = confirmedLive(worker);
        workRequestService.cancelByWorker(worker, next, new CancelRequest(CancelRequest.Reason.OTHER, " Bike broke down "));
        assertEquals("OTHER: Bike broke down", jdbc.queryForObject("""
                SELECT cancel_reason || ': ' || cancel_note FROM work_request_history
                WHERE request_id = ? AND to_status = 'CANCELLED'""", String.class, next));
    }

    @Test
    void closedAppIsStillAskedWhenThePhoneGetsPush() {
        Long worker = onlineWorker(mason, 1, 10);
        jdbc.update("UPDATE worker_profiles SET last_seen_at = NOW() - INTERVAL '10 minutes' WHERE user_id = ?", worker);
        request(customer, 1, 5);
        workRequestService.runMatching();
        assertNull(workerService.getHome(worker).request());

        jdbc.update("UPDATE worker_profiles SET last_seen_at = NOW() - INTERVAL '10 minutes' WHERE user_id = ?", worker);
        String endpoint = "https://fcm.googleapis.com/fcm/send/" + UUID.randomUUID();
        Subscribe browser = new Subscribe(endpoint,
                "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
                "BTBZMqHH6r4Tts7J_aSIgg", "bn");
        pushService.subscribe(worker, browser);
        // Nobody else can turn it off.
        pushService.unsubscribe(customer, endpoint);
        workRequestService.runMatching();
        assertNotNull(workerService.getHome(worker).request());
    }

    @Test
    void radiusGrowsAndDeclinedRequestMovesToTheNextWorker() {
        Long near = onlineWorker(mason, 3, 20);
        Long far = onlineWorker(mason, 14, 20);
        request(customer, 1, 5);

        workRequestService.runMatching();
        assertNull(workerService.getHome(far).request());
        workRequestService.decline(near, workerService.getHome(near).request().id());
        workRequestService.runMatching();

        assertNull(workerService.getHome(near).request());
        assertNotNull(workerService.getHome(far).request());
    }

    @Test
    void acceptHoldsTheSlotAndConfirmUnlocksContact() {
        Long first = onlineWorker(mason, 1, 10);
        Long second = onlineWorker(mason, 2, 10);
        Long requestId = request(customer, 1, 5);
        workRequestService.runMatching();
        Long secondDispatch = workerService.getHome(second).request().id();

        workRequestService.accept(first, workerService.getHome(first).request().id());

        Home held = workerService.getHome(first);
        assertEquals("HELD", held.current().status());
        assertNull(held.current().customerPhone());
        assertNull(held.current().address());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ApiException.class,
                () -> workRequestService.accept(second, secondDispatch)).getStatus());
        assertThrows(ApiException.class, () -> workRequestService.confirm(user(UserRole.CUSTOMER), requestId));

        workRequestService.confirm(customer, requestId);
        assertEquals("CONFIRMED", workerService.getHome(first).current().status());
        assertNotNull(workerService.getHome(first).current().address());

        // The confirmed time is taken, other times are free.
        request(user(UserRole.CUSTOMER), 3, 8);
        workRequestService.runMatching();
        assertNull(workerService.getHome(first).request());
        request(user(UserRole.CUSTOMER), 5, 8);
        workRequestService.runMatching();
        assertNotNull(workerService.getHome(first).request());
    }

    @Test
    void unconfirmedHoldExpiresAndFreesTheSlot() {
        Long worker = onlineWorker(mason, 1, 10);
        Long requestId = request(customer, 1, 5);
        workRequestService.runMatching();
        workRequestService.accept(worker, workerService.getHome(worker).request().id());

        jdbc.update("UPDATE work_requests SET hold_expires_at = NOW() - INTERVAL '1 second' WHERE id = ?", requestId);
        assertThrows(ApiException.class, () -> workRequestService.confirm(customer, requestId));
        workRequestService.runMatching();

        assertNull(workerService.getHome(worker).current());
        request(user(UserRole.CUSTOMER), 1, 5);
        workRequestService.runMatching();
        assertNotNull(workerService.getHome(worker).request());
    }

    @Test
    void customerFollowsTheRequestAndSeesThePhoneOnlyAfterConfirm() {
        Long worker = onlineWorker(mason, 2, 10);
        Long requestId = request(customer, 1, 5);
        workRequestService.runMatching();

        Details open = workRequestService.getRequests(customer).getFirst();
        assertEquals("OPEN", open.status());
        assertEquals(1, open.workersAsked());
        assertEquals(LAT, open.latitude(), 0.0001);
        assertNull(open.worker());

        workRequestService.accept(worker, workerService.getHome(worker).request().id());
        Details held = workRequestService.getRequests(customer).getFirst();
        assertEquals("HELD", held.status());
        assertEquals(300, held.secondsLeft(), 5);
        assertEquals(2.0, held.worker().distanceKm(), 0.1);
        assertNull(held.worker().phone());

        workRequestService.confirm(customer, requestId);
        Details confirmed = workRequestService.getRequests(customer).getFirst();
        assertNotNull(confirmed.worker().phone());
        assertNull(confirmed.secondsLeft());
        assertEquals(0, workRequestService.getRequests(user(UserRole.CUSTOMER)).size());
    }

    @Test
    void cancelStopsTheSearchAndFreesTheHeldSlot() {
        Long worker = onlineWorker(mason, 1, 10);
        Long open = request(customer, 1, 5);
        workRequestService.runMatching();
        Long dispatch = workerService.getHome(worker).request().id();
        assertThrows(ApiException.class, () -> workRequestService.cancel(user(UserRole.CUSTOMER), open, CUSTOMER_WHY));

        workRequestService.cancel(customer, open, CUSTOMER_WHY);
        assertNull(workerService.getHome(worker).request());
        assertThrows(ApiException.class, () -> workRequestService.accept(worker, dispatch));

        // One active request per customer, so this also shows that the cancelled one no longer counts.
        Long held = request(customer, 1, 5);
        workRequestService.runMatching();
        workRequestService.accept(worker, workerService.getHome(worker).request().id());
        workRequestService.cancel(customer, held, CUSTOMER_WHY);
        assertNull(workerService.getHome(worker).current());
        assertThrows(ApiException.class, () -> workRequestService.confirm(customer, held));

        request(customer, 1, 5);
        workRequestService.runMatching();
        assertNotNull(workerService.getHome(worker).request());
    }

    @Test
    void tooManyRequestsInAnHourAreStopped() {
        for (int i = 0; i < WorkRequestService.MAX_PER_HOUR; i++) {
            workRequestService.cancel(customer, request(customer, 1, 5), CUSTOMER_WHY);
        }
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, assertThrows(ApiException.class,
                () -> request(customer, 1, 5)).getStatus());
    }

    @Test
    void customerSeesServicesAndRoundedWorkersNearby() {
        Long near = onlineWorker(mason, 2.1, 10);
        onlineWorker(mason, 25, 10);
        Gig shown = workerService.createGig(near, gig(mason, true));
        workerService.createGig(near, gig(plumber, false));
        assertStatus(HttpStatus.BAD_REQUEST, () -> dashboardService.getWorkerMap(customer, null, null));
        jdbc.update("UPDATE users SET location = ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography WHERE id = ?",
                LNG, LAT, customer);

        var map = dashboardService.getWorkerMap(customer, null, null);
        assertEquals(1, map.workers().size());
        var worker = map.workers().getFirst();
        assertEquals(near, worker.workerId());
        assertEquals(mason, worker.skills().getFirst().id());
        assertEquals(Math.rint(worker.latitude() / 0.005), worker.latitude() / 0.005, 0.0001);

        jdbc.update("UPDATE worker_profiles SET is_online = FALSE WHERE user_id = ?", near);
        assertEquals(List.of(), dashboardService.getWorkerMap(customer, null, null).workers());

        // A shared database can hold other services, but none is this near.
        assertEquals(shown.id(), dashboardService.getGigs(customer, null, 0).items().getFirst().id());
        assertEquals(shown.id(), dashboardService.getGigs(customer, mason, 0).items().getFirst().id());
        assertEquals(false, dashboardService.getGigs(customer, plumber, 0).items().stream()
                .anyMatch(gig -> gig.workerId().equals(near)));
        assertEquals(List.of(shown.id()),
                marketplaceService.getWorkerProfile(usernameOf(near)).gigs().stream().map(Gig::id).toList());
    }

    @Test
    void liveRequestsAreForTodayOnly() {
        assertStatus(HttpStatus.BAD_REQUEST, () -> workRequestService.create(customer, booking(null, 1)));
        assertStatus(HttpStatus.BAD_REQUEST, () -> workRequestService.create(customer, booking(null, -1)));
    }

    @Test
    void advanceBookingWaitsForPaymentAndKeepsContactLocked() {
        Long worker = worker(mason, 10);
        Long id = workRequestService.create(customer, booking(worker, 1)).id();
        assertEquals("REQUESTED", workerService.getWork(worker).requests().getFirst().status());
        assertNull(workerService.getHome(worker).current());
        assertEquals(Type.PRICE_OFFERED, lastNotification(worker));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.acceptBooking(worker(mason, 10), id));

        workRequestService.acceptBooking(worker, id);

        Details waiting = workRequestService.getRequests(customer).getFirst();
        assertEquals("AWAITING_PAYMENT", waiting.status());
        assertEquals(500, waiting.advanceAmount());
        assertEquals(300, waiting.secondsLeft(), 5);
        assertNull(waiting.worker().phone());
        assertNull(workerService.getHome(worker).current().address());
        assertNull(workerService.getHome(worker).current().customerPhone());
        assertNoChat(() -> chatService.send(customer, id, "Hello"));
        assertEquals(Type.PAYMENT_NEEDED, lastNotification(customer));
        // Nobody can skip the payment, and nobody else gets the time meanwhile.
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.confirm(customer, id));
        Long other = user(UserRole.CUSTOMER);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.create(other, booking(worker, 1)));

        endHold(worker);
        workRequestService.runMatching();
        assertEquals("EXPIRED", workRequestService.getRequests(customer).getFirst().status());
        assertEquals(Type.HOLD_EXPIRED, lastNotification(customer));
        assertEquals(Type.BOOKING_EXPIRED, lastNotification(worker));
        workRequestService.create(other, booking(worker, 1));
    }

    @Test
    void anOfferForTodayIsConfirmedWhenTheWorkerAgrees() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = workRequestService.create(customer, booking(worker, 0)).id();
        assertEquals("REQUESTED", workRequestService.getRequests(customer).getFirst().status());
        assertEquals(Type.PRICE_OFFERED, lastNotification(worker));
        workRequestService.acceptBooking(worker, id);
        assertEquals("CONFIRMED", workRequestService.getRequests(customer).getFirst().status());
        assertEquals(Type.WORKER_BOOKED, lastNotification(customer));
        assertEquals(Type.BOOKING_CONFIRMED, lastNotification(worker));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.create(customer, booking(worker, 0)));
    }

    @Test
    void listedPriceForTodayStillAsksTheWorker() {
        Long worker = onlineWorker(mason, 1, 10);
        WorkRequestResponse asked = workRequestService.create(customer, booking(worker, 0, null, "800"));
        assertEquals("REQUESTED", asked.status());
        assertEquals(Type.BOOKING_REQUESTED, lastNotification(worker));
        assertEquals(0, marketplaceService.getBusyTimes(worker).size());

        workRequestService.acceptBooking(worker, asked.id());
        assertEquals(Type.WORKER_BOOKED, lastNotification(customer));
        assertNotNull(workerService.getHome(worker).current().address());
        assertEquals(1, marketplaceService.getBusyTimes(worker).size());
    }

    @Test
    void workerSeesTheCustomerAndOnlyTheRoughAreaBeforeAccepting() {
        Long worker = onlineWorker(mason, 1, 10);
        CreateWorkRequest near = booking(worker, 0);
        Long id = workRequestService.create(customer, new CreateWorkRequest(
                worker, null, mason, null, near.offerAmount(), "Area", "House 1", LAT + 0.0012, LNG + 0.0012,
                near.startAt(), near.endAt())).id();

        BookingDetails asked = workerService.getBooking(worker, id);
        assertEquals("Test User", asked.customerName());
        assertEquals(false, asked.exact());
        assertEquals(LAT, asked.latitude(), 0.00001);
        assertNull(asked.work().address());
        assertNull(asked.work().customerPhone());
        assertStatus(HttpStatus.NOT_FOUND, () -> workerService.getBooking(worker(mason, 10), id));

        workRequestService.acceptBooking(worker, id);
        BookingDetails confirmed = workerService.getBooking(worker, id);
        assertEquals(LAT + 0.0012, confirmed.latitude(), 0.00001);
        assertNotNull(confirmed.work().address());
    }

    @Test
    void workIsCompletedOnlyWhenBothAgree() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = workRequestService.create(customer, booking(worker, 0)).id();
        workRequestService.acceptBooking(worker, id);
        // Not before the work has started.
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.complete(worker, UserRole.WORKER, id));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.complete(customer, UserRole.CUSTOMER, id));
        jdbc.update("UPDATE work_requests SET start_at = NOW() - INTERVAL '1 hour' WHERE id = ?", id);

        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.complete(onlineWorker(mason, 1, 10), UserRole.WORKER, id));
        workRequestService.complete(worker, UserRole.WORKER, id);
        assertEquals(Type.COMPLETION_SUBMITTED, lastNotification(customer));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.complete(worker, UserRole.WORKER, id));
        Details waiting = workRequestService.getRequests(customer).getFirst();
        assertEquals("CONFIRMED", waiting.status());
        assertEquals("WORKER", waiting.completionBy());
        // Only the other side is asked, and nobody can answer their own report.
        assertEquals(false, reviewService.getPending(customer).getFirst().completed());
        assertEquals(0, reviewService.getPending(worker).size());
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.rejectCompletion(worker, UserRole.WORKER, id));
        assertStatus(HttpStatus.CONFLICT, () -> reviewService.create(worker, new CreateReview(id, 5, null)));

        workRequestService.rejectCompletion(customer, UserRole.CUSTOMER, id);
        assertEquals(Type.COMPLETION_REJECTED, lastNotification(worker));
        assertNull(workerService.getHome(worker).current().completionBy());
        assertEquals(0, reviewService.getPending(customer).size());
        workRequestService.complete(worker, UserRole.WORKER, id);

        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.complete(user(UserRole.CUSTOMER), UserRole.CUSTOMER, id));
        workRequestService.complete(customer, UserRole.CUSTOMER, id);
        assertEquals(Type.WORK_COMPLETED, lastNotification(customer));
        assertEquals(Type.WORK_COMPLETED, lastNotification(worker));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.complete(customer, UserRole.CUSTOMER, id));
        // In the history for both, without chat, phone number or busy time.
        assertEquals("COMPLETED", workRequestService.getRequests(customer).getFirst().status());
        assertNull(workRequestService.getRequests(customer).getFirst().worker().phone());
        assertEquals("COMPLETED", workerService.getWork(worker).requests().getFirst().status());
        assertNull(workerService.getHome(worker).current());
        assertEquals(0, chatService.getChats(customer).size());
        assertEquals(0, chatService.getChats(worker).size());
        assertNoChat(() -> chatService.send(worker, id, "Hello"));
        assertEquals(0, marketplaceService.getBusyTimes(worker).size());
    }

    @Test
    void extraTimeIsChargedAfterTheFreeMinutes() {
        Long worker = onlineWorker(mason, 1, 10);
        // 4 hours for 900, so an extra hour costs 225 + 100.
        Long id = workRequestService.create(customer, booking(worker, 0)).id();
        workRequestService.acceptBooking(worker, id);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.start(onlineWorker(mason, 1, 10), id, AT_WORK));
        jdbc.update("UPDATE work_requests SET start_at = start_at + INTERVAL '2 hours', end_at = end_at + INTERVAL '2 hours' WHERE id = ?", id);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.start(worker, id, AT_WORK));
        jdbc.update("UPDATE work_requests SET start_at = start_at - INTERVAL '2 hours', end_at = end_at - INTERVAL '2 hours' WHERE id = ?", id);

        assertEquals(100, workerService.getHome(worker).current().startPlace().radiusMeters());
        assertStatus(HttpStatus.PRECONDITION_FAILED, () -> workRequestService.start(
                worker, id, new StartRequest(LAT + 0.12 * KM_IN_LAT, LNG)));
        workRequestService.start(worker, id, AT_WORK);
        assertEquals(Type.WORK_STARTED, lastNotification(customer));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.start(worker, id, AT_WORK));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.cancel(customer, id, CUSTOMER_WHY));
        Details running = workRequestService.getRequests(customer).getFirst();
        assertEquals(0, new BigDecimal("325").compareTo(running.extraHourlyRate()));
        assertNull(running.bill());

        // 15 minutes over are free.
        workedFor(id, 4 * 60 + 15);
        workRequestService.complete(worker, UserRole.WORKER, id);
        assertBill(0, "0", "900", workRequestService.getRequests(customer).getFirst().bill());
        workRequestService.rejectCompletion(customer, UserRole.CUSTOMER, id);
        assertNull(workerService.getHome(worker).current().bill());

        // 75 minutes over, 60 of them are charged. The customer sees it before agreeing.
        workedFor(id, 5 * 60 + 15);
        workRequestService.complete(worker, UserRole.WORKER, id);
        assertBill(60, "325", "1225", reviewService.getPending(customer).getFirst().bill());
        workRequestService.complete(customer, UserRole.CUSTOMER, id);
        assertBill(60, "325", "1225", workerService.getBooking(worker, id).work().bill());
        assertBill(60, "325", "1225", workRequestRepository.findReceipt(id).bill());
        assertMoney("0", worker);
    }

    @Test
    void advanceCountsTowardsThePriceAndTheWorkerGetsIt() {
        Long worker = worker(mason, 10);
        Long id = paidBooking(worker);
        jdbc.update("UPDATE work_requests SET start_at = start_at - INTERVAL '2 days', end_at = end_at - INTERVAL '2 days' WHERE id = ?", id);
        // Without a pressed start button there is no extra time.
        workRequestService.complete(customer, UserRole.CUSTOMER, id);
        workRequestService.complete(worker, UserRole.WORKER, id);
        var bill = workRequestService.getRequests(customer).getFirst().bill();
        assertBill(0, "0", "300", bill);
        assertEquals(0, new BigDecimal("500").compareTo(bill.advanceCredit()));
        assertMoney("500", worker);
        assertMoney("0", customer);
    }

    @Test
    void advanceAboveThePriceGoesBackToTheCustomer() {
        Long worker = worker(mason, 10);
        Long id = paidBooking(worker);
        jdbc.update("""
                UPDATE work_requests SET offer_amount = 300, start_at = start_at - INTERVAL '2 days',
                                         end_at = end_at - INTERVAL '2 days' WHERE id = ?""", id);
        workRequestService.complete(customer, UserRole.CUSTOMER, id);
        workRequestService.complete(worker, UserRole.WORKER, id);
        assertMoney("300", worker);
        assertMoney("200", customer);
    }

    @Test
    void bothSidesRateCompletedWorkOnce() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = workRequestService.create(customer, booking(worker, 0)).id();
        workRequestService.acceptBooking(worker, id);
        jdbc.update("UPDATE work_requests SET start_at = NOW() - INTERVAL '1 hour' WHERE id = ?", id);
        // The customer can say it first too, then the worker has to agree.
        assertEquals("CONFIRMED", workRequestService.complete(customer, UserRole.CUSTOMER, id).status());
        assertEquals(Type.COMPLETION_SUBMITTED, lastNotification(worker));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.complete(customer, UserRole.CUSTOMER, id));
        workRequestService.rejectCompletion(worker, UserRole.WORKER, id);
        assertEquals(Type.COMPLETION_REJECTED, lastNotification(customer));
        workRequestService.complete(customer, UserRole.CUSTOMER, id);
        assertEquals("CUSTOMER", workerService.getHome(worker).current().completionBy());
        assertEquals("COMPLETED", workRequestService.complete(worker, UserRole.WORKER, id).status());

        assertEquals(id, reviewService.getPending(customer).getFirst().requestId());
        assertEquals("Test User", reviewService.getPending(worker).getFirst().otherName());
        reviewService.create(customer, new CreateReview(id, 4, "  Good work "));
        reviewService.create(worker, new CreateReview(id, 5, " "));
        assertStatus(HttpStatus.CONFLICT, () -> reviewService.create(customer, new CreateReview(id, 1, null)));
        assertStatus(HttpStatus.CONFLICT,
                () -> reviewService.create(user(UserRole.CUSTOMER), new CreateReview(id, 1, null)));

        assertEquals(0, reviewService.getPending(customer).size());
        var profile = marketplaceService.getWorkerProfile(usernameOf(worker));
        assertEquals(4.0, profile.averageRating());
        assertEquals("Good work", profile.reviews().getFirst().comment());
        assertEquals(1, profile.completedJobsCount());
        assertEquals(5.0, workerService.getBooking(worker, id).averageRating());
    }

    @Test
    void listedPriceComesFromTheServiceNotFromTheCustomer() {
        Long worker = onlineWorker(mason, 1, 10);
        Long hourly = workerService.createGig(worker,
                new GigRequest(mason, "Wall", null, new BigDecimal("150"), PriceUnit.HOURLY, true)).id();
        // Four hours at 150 are 600. Neither the hourly price nor the daily wage is the listed total here.
        for (String wrong : List.of("150", "800")) {
            assertEquals("REQUESTED", workRequestService.create(customer, booking(worker, 1, hourly, wrong)).status());
            workRequestService.declineBooking(worker, workRequestService.getRequests(customer).getFirst().id());
        }
        // A service of someone else has no price for this worker.
        Long foreign = workerService.createGig(onlineWorker(mason, 1, 10), gig(mason, true)).id();
        assertEquals("REQUESTED", workRequestService.create(customer, booking(worker, 1, foreign, "900")).status());
        workRequestService.declineBooking(worker, workRequestService.getRequests(customer).getFirst().id());
        assertEquals("AWAITING_PAYMENT", workRequestService.create(customer, booking(worker, 1, hourly, "600")).status());
    }

    @Test
    void verifiedPaymentConfirmsAnAdvanceBookingOnce() {
        Long worker = worker(mason, 10);
        Long id = workRequestService.create(customer, booking(worker, 1, null, "800")).id();
        Details waiting = workRequestService.getRequests(customer).getFirst();
        assertEquals("AWAITING_PAYMENT", waiting.status());
        assertEquals(true, waiting.autoAccepted());
        assertEquals(0, notificationService.getLatest(worker).items().size());
        assertStatus(HttpStatus.CONFLICT, () -> paymentService.start(user(UserRole.CUSTOMER), id));
        String tranId = startPayment(id);

        // What the browser brings back proves nothing.
        assertEquals(Result.FAILED, paymentService.complete(tranId, "made-up"));
        gatewayConfirms("other", "KB-someone-else", "500", "BDT");
        assertEquals(Result.FAILED, paymentService.complete(tranId, "other"));
        assertEquals("AWAITING_PAYMENT", workRequestService.getRequests(customer).getFirst().status());

        gatewayConfirms("val", tranId, "500.00", "BDT");
        assertEquals(Result.SUCCESS, paymentService.complete(tranId, "val"));
        assertEquals(Result.SUCCESS, paymentService.complete(tranId, "val"));
        assertEquals("CONFIRMED", workRequestService.getRequests(customer).getFirst().status());
        assertEquals(0, new BigDecimal("500").compareTo(workRequestRepository.findReceipt(id).advancePaid()));
        assertEquals(1, notificationService.getLatest(worker).items().size());
        chatService.send(customer, id, "Hello");
    }

    @Test
    void wrongPaymentsAreKeptForReviewAndLateOnesGoBack() {
        Long worker = worker(mason, 10);
        Long id = workRequestService.create(customer, booking(worker, 1, null, "800")).id();
        String cheap = startPayment(id);
        String late = startPayment(id);
        gatewayConfirms("cheap", cheap, "5", "BDT");
        assertEquals(Result.REVIEW, paymentService.complete(cheap, "cheap"));
        assertEquals("AWAITING_PAYMENT", workRequestService.getRequests(customer).getFirst().status());

        endHold(worker);
        workRequestService.runMatching();
        assertEquals(0, notificationService.getLatest(worker).items().size());
        gatewayConfirms("late", late, "500", "BDT");
        assertEquals(Result.REFUNDED, paymentService.complete(late, "late"));
        assertEquals(Result.REFUNDED, paymentService.complete(late, "late"));
        assertEquals("EXPIRED", workRequestService.getRequests(customer).getFirst().status());
        assertMoney("500", customer);
        assertEquals(Type.PAYOUT_WAITING, lastNotification(customer));
        assertEquals(0, marketplaceService.getBusyTimes(worker).size());
    }

    @Test
    void customerWhoCancelsAPaidBookingGetsAPartBack() {
        Long worker = worker(mason, 10);
        jdbc.update("UPDATE users SET bkash_number = '01711000000' WHERE id = ?", worker);
        Long id = paidBooking(worker);
        Details paid = workRequestService.getRequests(customer).getFirst();
        assertEquals(true, paid.cancellable());
        assertEquals(0, new BigDecimal("200").compareTo(paid.refund()));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.cancel(user(UserRole.CUSTOMER), id, CUSTOMER_WHY));

        workRequestService.cancel(customer, id, CUSTOMER_WHY);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.cancel(customer, id, CUSTOMER_WHY));
        assertMoney("200", customer);
        assertMoney("200", worker);
        assertEquals("CUSTOMER", workRequestService.getRequests(customer).getFirst().cancelledBy());
        assertEquals(Type.PAYOUT_SENT, lastNotification(worker));
        // It is past work of the worker, without the way to reach the customer.
        var past = workerService.getWork(worker).requests().getFirst();
        assertEquals("CUSTOMER", past.cancelledBy());
        assertNull(past.customerPhone());
        assertNull(past.address());
        assertEquals(false, workerService.getBooking(worker, id).exact());
        assertNull(workerService.getHome(worker).current());
        assertEquals(0, marketplaceService.getBusyTimes(worker).size());
        assertNoChat(() -> chatService.send(customer, id, "Hello"));

        // The money waits until there is a number to send it to.
        assertEquals(Type.PAYOUT_WAITING, lastNotification(customer));
        profileService.updateProfile(customer, new UpdateProfileRequest("Test User", null, "01811000000", null));
        assertEquals(Type.PAYOUT_SENT, lastNotification(customer));
        assertEquals(0, jdbc.queryForObject(
                "SELECT COUNT(*) FROM payouts WHERE user_id = ? AND sent_at IS NULL", Integer.class, customer));
    }

    @Test
    void customerGetsAllOfTheAdvanceBackWhenTheWorkerCancels() {
        Long worker = worker(mason, 10);
        Long id = paidBooking(worker);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.cancelByWorker(worker(mason, 10), id, WORKER_WHY));

        workRequestService.cancelByWorker(worker, id, WORKER_WHY);
        assertMoney("500", customer);
        assertMoney("0", worker);
        Details cancelled = workRequestService.getRequests(customer).getFirst();
        assertEquals("WORKER", cancelled.cancelledBy());
        assertEquals(0, new BigDecimal("500").compareTo(cancelled.refund()));
        // Only live requests are searched again.
        assertNull(cancelled.replacedBy());
    }

    @Test
    void customerGetsAllOfTheAdvanceBackWhenTheWorkerDoesNotStart() {
        Long worker = worker(mason, 10);
        Long id = paidBooking(worker);
        assertEquals(false, workRequestService.getRequests(customer).getFirst().canReportNoShow());
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.reportNoShow(customer, id));

        jdbc.update("""
                UPDATE work_requests SET created_at = NOW() - INTERVAL '1 day', start_at = NOW() - INTERVAL '1 minute'
                WHERE id = ?""", id);
        // Saying that the work is done does not help a worker who never started.
        workRequestService.complete(worker, UserRole.WORKER, id);
        assertEquals(true, workRequestService.getRequests(customer).getFirst().canReportNoShow());
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.reportNoShow(user(UserRole.CUSTOMER), id));
        workRequestService.reportNoShow(customer, id);

        assertMoney("500", customer);
        assertMoney("0", worker);
        Details cancelled = workRequestService.getRequests(customer).getFirst();
        assertEquals("CANCELLED", cancelled.status());
        assertEquals("NO_SHOW", cancelled.cancelledBy());
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.reportNoShow(customer, id));
    }

    @Test
    void noShowIsNotPossibleAfterTheStartAndWaitsAnHourForWorkThatStartsRightAway() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = confirmedLive(worker);
        jdbc.update("UPDATE work_requests SET start_at = NOW() - INTERVAL '59 minutes' WHERE id = ?", id);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.reportNoShow(customer, id));
        jdbc.update("UPDATE work_requests SET start_at = NOW() - INTERVAL '61 minutes' WHERE id = ?", id);
        assertEquals(true, workRequestService.getRequests(customer).getFirst().canReportNoShow());
        workRequestService.start(worker, id, AT_WORK);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.reportNoShow(customer, id));
    }

    @Test
    void noShowCountsAgainstTheWorkerAndOpensThePlaceOfAJob() {
        Long absent = onlineWorker(mason, 1.8, 20);
        for (int i = 0; i < 3; i++) {
            Long jobId = jobPostService.create(customer, job(1, 0)).id();
            workerService.apply(absent, jobId);
            accept(jobId, absent);
            Long id = workRequestService.getRequests(customer).getFirst().id();
            jdbc.update("""
                    UPDATE work_requests SET created_at = NOW() - INTERVAL '3 hours', start_at = NOW() - INTERVAL '1 minute'
                    WHERE id = ?""", id);
            workRequestService.reportNoShow(customer, id);
            assertEquals(1, jobPostService.getJob(customer, jobId).job().workersLeft());
        }
        assertEquals(Type.WORKER_NO_SHOW, lastNotification(customer));
        assertEquals(Type.MARKED_NO_SHOW, lastNotification(absent));

        for (int i = 0; i < 3; i++) {
            onlineWorker(mason, 2, 20);
        }
        request(customer, 1, 5);
        workRequestService.runMatching();
        // Nearest, but the three others are asked first.
        assertNull(workerService.getHome(absent).request());
        endResponseTime();
        assertNotNull(workerService.getHome(absent).request());
    }

    @Test
    void onlyTheCustomerSeesTheWorkerOnTheWayUntilTheWorkStarts() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = confirmedLive(worker);
        assertEquals(true, workRequestService.getRequests(customer).getFirst().onTheWay());
        assertNull(workerLocationService.find(customer, id).secondsAgo());
        StartRequest near = new StartRequest(LAT + KM_IN_LAT, LNG);
        workerLocationService.share(worker, id, near);
        assertEquals(near.latitude(), workerLocationService.find(customer, id).latitude());
        assertStatus(HttpStatus.CONFLICT, () -> workerLocationService.find(user(UserRole.CUSTOMER), id));
        assertStatus(HttpStatus.CONFLICT, () -> workerLocationService.share(worker(mason, 10), id, near));

        // Nobody is followed long before the work.
        jdbc.update("UPDATE work_requests SET start_at = NOW() + INTERVAL '61 minutes', end_at = NOW() + INTERVAL '5 hours' WHERE id = ?", id);
        assertStatus(HttpStatus.CONFLICT, () -> workerLocationService.share(worker, id, near));
        jdbc.update("UPDATE work_requests SET start_at = NOW() WHERE id = ?", id);
        workRequestService.start(worker, id, AT_WORK);
        assertStatus(HttpStatus.CONFLICT, () -> workerLocationService.share(worker, id, near));
        assertStatus(HttpStatus.CONFLICT, () -> workerLocationService.find(customer, id));
        assertEquals(false, workRequestService.getRequests(customer).getFirst().onTheWay());
    }

    @Test
    void confirmedWorkCanBeCancelledUntilTheWorkerStarts() {
        Long worker = onlineWorker(mason, 1, 10);
        Long later = workRequestService.create(customer, booking(worker, 0)).id();
        workRequestService.acceptBooking(worker, later);
        jdbc.update("""
                UPDATE work_requests SET created_at = NOW() - INTERVAL '3 hours', start_at = NOW() - INTERVAL '1 minute'
                WHERE id = ?""", later);
        // The booked time has passed, but the worker has not started.
        assertEquals(true, workerService.getHome(worker).current().cancellable());
        workRequestService.start(worker, later, AT_WORK);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.cancelByWorker(worker, later, WORKER_WHY));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.cancel(customer, later, CUSTOMER_WHY));
    }

    @Test
    void liveRequestIsSearchedAgainWhenTheWorkerCancels() {
        Long first = onlineWorker(mason, 1, 10);
        Long id = confirmedLive(first);
        // The worker accepted 4 minutes into the search, so 6 are left.
        jdbc.update("UPDATE work_requests SET search_expires_at = NOW() + INTERVAL '6 minutes', start_at = NOW() - INTERVAL '20 minutes' WHERE id = ?", id);
        chatService.send(customer, id, "Private");

        workRequestService.cancelByWorker(first, id, WORKER_WHY);

        Details next = workRequestService.getRequests(customer).getFirst();
        assertEquals("OPEN", next.status());
        assertEquals(true, next.replacement());
        assertEquals(360, next.secondsLeft(), 5);
        assertEquals(next.id(), workRequestService.getRequests(customer).get(1).replacedBy());
        assertEquals(Type.REPLACEMENT_SEARCH, lastNotification(customer));

        // Distance alone counts now, and who cancelled is not asked again.
        Long lowRated = onlineWorker(mason, 0.5, 10);
        rate(lowRated, 1);
        Long wellRated = onlineWorker(mason, 2, 10);
        workRequestService.runMatching();
        assertNull(workerService.getHome(first).request());
        assertNotNull(workerService.getHome(lowRated).request());
        assertNotNull(workerService.getHome(wellRated).request());

        // Almost no time left still gives 3 minutes, and nobody who cancelled comes back.
        workRequestService.accept(lowRated, workerService.getHome(lowRated).request().id());
        workRequestService.confirm(customer, next.id());
        assertNoChat(() -> chatService.send(lowRated, id, "Hello"));
        jdbc.update("UPDATE work_requests SET search_expires_at = NOW() WHERE id = ?", next.id());
        workRequestService.cancelByWorker(lowRated, next.id(), WORKER_WHY);
        assertEquals(180, workRequestService.getRequests(customer).getFirst().secondsLeft(), 5);
        workRequestService.runMatching();
        assertNull(workerService.getHome(first).request());
        assertNull(workerService.getHome(lowRated).request());
        assertNotNull(workerService.getHome(wellRated).request());
    }

    @Test
    void noSecondSearchWhileAnotherLiveRequestRuns() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = confirmedLive(worker);
        request(customer, 1, 5);
        workRequestService.cancelByWorker(worker, id, WORKER_WHY);
        assertEquals(Type.WORKER_CANCELLED, lastNotification(customer));
    }

    @Test
    void customersWhoCancelOftenAreServedLaterAndByLowRatedWorkersFirst() {
        Long worker = onlineWorker(mason, 1, 10);
        for (int i = 0; i < 3; i++) {
            workRequestService.cancel(customer, confirmedLive(worker), CUSTOMER_WHY);
        }
        // Three are free.
        workRequestService.cancel(customer, confirmedLive(worker), CUSTOMER_WHY);

        Long lowRated = onlineWorker(mason, 4, 10);
        rate(lowRated, 2);
        Long id = request(customer, 1, 5);
        workRequestService.runMatching();
        assertNull(workerService.getHome(lowRated).request());
        jdbc.update("UPDATE work_requests SET created_at = NOW() - INTERVAL '16 seconds' WHERE id = ?", id);
        workRequestService.runMatching();
        assertNotNull(workerService.getHome(lowRated).request());
        assertNull(workerService.getHome(worker).request());
        endResponseTime();
        assertNotNull(workerService.getHome(worker).request());
    }

    @Test
    void postNeedsAPhoneNumber() {
        userRepository.findById(customer).orElseThrow().setPhone(null);
        assertStatus(HttpStatus.PRECONDITION_FAILED, () -> jobPostService.create(customer, job(1, 0)));
        assertEquals(0, jobPostService.getJobs(customer).size());
    }

    @Test
    void placeOfAJobIsOpenAgainWhenTheWorkerCancels() {
        Long jobId = jobPostService.create(customer, job(1, 0)).id();
        Long worker = worker(mason, 10);
        workerService.apply(worker, jobId);
        accept(jobId, worker);
        assertEquals("FILLED", jobPostService.getJob(customer, jobId).job().status());
        workRequestService.cancelByWorker(worker, workerService.getWork(worker).requests().getFirst().id(), WORKER_WHY);
        assertEquals("OPEN", jobPostService.getJob(customer, jobId).job().status());
        assertEquals("REJECTED", workerService.getWork(worker).applications().getFirst().status());
        // Only once: as the application, which can be sent again.
        assertEquals(0, workerService.getWork(worker).requests().size());
        assertNull(workerService.getWork(worker).applications().getFirst().bookingId());
    }

    @Test
    void jobThatTheCustomerReportedIsPastWorkAndNotALostApplication() {
        Long jobId = jobPostService.create(customer, job(1, 0)).id();
        Long worker = worker(mason, 10);
        workerService.apply(worker, jobId);
        accept(jobId, worker);
        Long id = workerService.getWork(worker).requests().getFirst().id();
        jdbc.update("""
                UPDATE work_requests SET created_at = NOW() - INTERVAL '1 day', start_at = NOW() - INTERVAL '1 minute'
                WHERE id = ?""", id);
        workRequestService.reportNoShow(customer, id);
        assertEquals("NO_SHOW", workerService.getWork(worker).requests().getFirst().cancelledBy());
        assertEquals(id, workerService.getWork(worker).applications().getFirst().bookingId());
    }

    @Test
    void unpaidBookingThatTheWorkerNeverHeardOfStaysHidden() {
        Long worker = worker(mason, 10);
        Long id = workRequestService.create(customer, booking(worker, 1)).id();
        workRequestService.cancel(customer, id, CUSTOMER_WHY);
        assertEquals(1, workerService.getWork(worker).requests().size());
        jdbc.update("UPDATE work_requests SET auto_accepted = TRUE WHERE id = ?", id);
        jdbc.update("UPDATE work_request_history SET from_status = 'AWAITING_PAYMENT' WHERE request_id = ?", id);
        assertEquals(0, workerService.getWork(worker).requests().size());
    }

    @Test
    void workerCanApplyAgainOnlyAfterCancellingTheBooking() {
        Long jobId = jobPostService.create(customer, job(1, 0)).id();
        Long worker = worker(mason, 10);
        workerService.apply(worker, jobId);
        accept(jobId, worker);
        var booking = workerService.getWork(worker).requests().getFirst();
        assertEquals(workerService.getWork(worker).applications().getFirst().title(), booking.jobTitle());
        assertEquals(booking.id(), workerService.getWork(worker).applications().getFirst().bookingId());
        workRequestService.cancelByWorker(worker, booking.id(), WORKER_WHY);

        assertEquals(true, workerService.getWork(worker).applications().getFirst().withdrawn());
        assertEquals(true, workerService.getWork(worker).applications().getFirst().open());
        // Find work and home offer it again.
        var offered = workerService.getJobs(worker, null, false, 0).items().stream()
                .filter(item -> item.id().equals(jobId)).findFirst().orElseThrow();
        assertEquals(false, offered.applied());
        assertEquals(true, offered.withdrawn());
        assertEquals(true, listsJob(worker, null, true, jobId));
        assertEquals(true, workerService.getJobMap(worker, LAT, LNG).jobs().stream()
                .filter(item -> item.job().id().equals(jobId)).findFirst().orElseThrow().job().withdrawn());
        // Everything here runs in one transaction, so the clock has to be moved by hand.
        jdbc.update("UPDATE work_request_history SET created_at = NOW() - INTERVAL '1 minute' WHERE request_id = ?", booking.id());
        jdbc.update("UPDATE job_applications SET created_at = NOW() - INTERVAL '1 hour' WHERE job_post_id = ?", jobId);
        workerService.apply(worker, jobId);
        assertEquals("PENDING", workerService.getWork(worker).applications().getFirst().status());
        assertEquals(false, listsJob(worker, null, true, jobId));

        // The customer says no this time, and that stays.
        Long application = jobPostService.getJob(customer, jobId).applicants().getFirst().applicationId();
        jobPostService.reject(customer, jobId, application);
        workerService.apply(worker, jobId);
        assertEquals("REJECTED", workerService.getWork(worker).applications().getFirst().status());
        assertEquals(false, workerService.getWork(worker).applications().getFirst().withdrawn());
        assertEquals(false, listsJob(worker, null, true, jobId));
    }

    @Test
    void postWithFreePlacesWaitsForANewTimeAfterItsStart() {
        Long jobId = jobPostService.create(customer, job(2, 0)).id();
        Long booked = worker(mason, 10);
        Long waiting = worker(mason, 10);
        workerService.apply(booked, jobId);
        workerService.apply(waiting, jobId);
        accept(jobId, booked);
        Long bookingId = workerService.getWork(booked).requests().getFirst().id();
        OffsetDateTime newStart = OffsetDateTime.now().plusHours(2);
        assertStatus(HttpStatus.GONE, () -> jobPostService.reschedule(customer, jobId, newStart));

        jdbc.update("UPDATE job_posts SET start_at = NOW() - INTERVAL '1 minute' WHERE id = ?", jobId);
        jdbc.update("UPDATE work_requests SET start_at = NOW() - INTERVAL '1 minute' WHERE id = ?", bookingId);
        assertEquals("UNFILLED", jobPostService.getJob(customer, jobId).job().status());
        assertStatus(HttpStatus.GONE, () -> accept(jobId, waiting));
        Long late = worker(mason, 10);
        assertStatus(HttpStatus.CONFLICT, () -> workerService.apply(late, jobId));
        assertStatus(HttpStatus.NOT_FOUND,
                () -> jobPostService.reschedule(user(UserRole.CUSTOMER), jobId, newStart));

        // A cancel after the start gives the place back too.
        workRequestService.cancelByWorker(booked, bookingId, WORKER_WHY);
        assertEquals(2, jobPostService.getJob(customer, jobId).job().workersLeft());

        jobPostService.reschedule(customer, jobId, newStart);
        assertEquals("OPEN", jobPostService.getJob(customer, jobId).job().status());
        assertEquals(Type.JOB_TIME_CHANGED, lastNotification(waiting));
        workerService.apply(late, jobId);
        accept(jobId, waiting);
        assertEquals(1, jobPostService.getJob(customer, jobId).job().workersLeft());

        jdbc.update("UPDATE job_posts SET start_at = NOW() - INTERVAL '13 hours' WHERE id = ?", jobId);
        assertEquals("EXPIRED", jobPostService.getJob(customer, jobId).job().status());
    }

    @Test
    void workerCanDeclineOrIgnoreABooking() {
        Long worker = worker(mason, 10);
        Long declined = workRequestService.create(customer, booking(worker, 1)).id();
        workRequestService.declineBooking(worker, declined);
        assertEquals(Type.WORKER_DECLINED, lastNotification(customer));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.acceptBooking(worker, declined));

        Long ignored = workRequestService.create(customer, booking(worker, 1)).id();
        jdbc.update("UPDATE work_requests SET search_expires_at = NOW() - INTERVAL '1 second' WHERE id = ?", ignored);
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.acceptBooking(worker, ignored));
        workRequestService.runMatching();
        assertEquals(Type.WORKER_SILENT, lastNotification(customer));
    }

    @Test
    void directBookingNeedsASuitableWorker() {
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> workRequestService.create(customer, booking(worker(plumber, 10), 1)));
        assertStatus(HttpStatus.FORBIDDEN,
                () -> workRequestService.create(customer, booking(user(UserRole.CUSTOMER), 1)));
        Long far = worker(mason, 10);
        jdbc.update("UPDATE users SET location = ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography WHERE id = ?",
                LNG, LAT + 12 * KM_IN_LAT, far);
        assertStatus(HttpStatus.PRECONDITION_FAILED, () -> workRequestService.create(customer, booking(far, 1)));
    }

    @Test
    void eachAcceptedApplicantTakesOnePlace() {
        Long first = onlineWorker(mason, 1, 10);
        Long second = onlineWorker(mason, 1, 10);
        Long third = onlineWorker(mason, 1, 10);
        Long jobId = jobPostService.create(customer, job(2, 1)).id();
        for (Long worker : List.of(first, second, third)) {
            workerService.apply(worker, jobId);
        }
        assertEquals(Type.NEW_APPLICATION, lastNotification(customer));
        assertStatus(HttpStatus.NOT_FOUND, () -> jobPostService.getJob(user(UserRole.CUSTOMER), jobId));

        accept(jobId, first);
        assertEquals(1, jobPostService.getJob(customer, jobId).job().workersLeft());
        assertEquals("PARTIALLY_FILLED", jobPostService.getJob(customer, jobId).job().status());
        assertEquals(1, workerService.getJobs(third, null, false, 0).items().getFirst().workersNeeded());
        assertEquals("AWAITING_PAYMENT", workerService.getHome(first).current().status());
        assertEquals(Type.APPLICATION_ACCEPTED, lastNotification(first));

        accept(jobId, second);
        assertEquals("FILLED", jobPostService.getJob(customer, jobId).job().status());
        assertStatus(HttpStatus.GONE, () -> accept(jobId, third));

        // Unpaid in time: the place is open again and the same worker can be chosen again.
        endHold(first);
        workRequestService.runMatching();
        assertEquals(1, jobPostService.getJob(customer, jobId).job().workersLeft());
        accept(jobId, first);
        jobPostService.cancel(customer, jobId);
        assertEquals(Type.APPLICATION_REJECTED, lastNotification(third));
        Long late = onlineWorker(mason, 1, 10);
        assertStatus(HttpStatus.CONFLICT, () -> workerService.apply(late, jobId));
    }

    @Test
    void acceptingForTodayConfirmsAtOnce() {
        Long worker = onlineWorker(mason, 1, 10);
        Long jobId = jobPostService.create(customer, job(1, 0)).id();
        workerService.apply(worker, jobId);
        accept(jobId, worker);
        assertEquals("CONFIRMED", workerService.getHome(worker).current().status());
        assertNotNull(workerService.getHome(worker).current().address());
        assertEquals(Type.APPLICATION_CONFIRMED, lastNotification(worker));
        assertEquals("CONFIRMED", workRequestService.getRequests(customer).getFirst().status());
    }

    @Test
    void acceptingABusyApplicantFails() {
        Long worker = onlineWorker(mason, 1, 10);
        Long jobId = jobPostService.create(customer, job(1, 1)).id();
        workerService.apply(worker, jobId);
        Long other = user(UserRole.CUSTOMER);
        workRequestService.acceptBooking(worker, workRequestService.create(other, booking(worker, 1)).id());
        assertStatus(HttpStatus.CONFLICT, () -> accept(jobId, worker));
    }

    @Test
    void notificationsAreReadUpToTheSeenOne() {
        Long worker = worker(mason, 10);
        workRequestService.cancel(customer, workRequestService.create(customer, booking(worker, 1)).id(), CUSTOMER_WHY);
        var all = notificationService.getLatest(worker);
        assertEquals(2, all.unread());
        assertEquals(1, notificationService.markRead(worker, all.items().getLast().id()).unread());
        // Someone else changes nothing for this worker.
        notificationService.markRead(customer, all.items().getFirst().id());
        assertEquals(1, notificationService.getLatest(worker).unread());
    }

    @Test
    void overlappingReservationIsRejectedByTheDatabase() {
        Long worker = onlineWorker(mason, 1, 10);
        request(customer, 1, 5);
        workRequestService.runMatching();
        Long dispatch = workerService.getHome(worker).request().id();
        // Another booking lands on the same time between dispatch and accept.
        Long other = request(user(UserRole.CUSTOMER), 2, 4);
        jdbc.update("""
                INSERT INTO worker_reservations (worker_id, request_id, during)
                SELECT ?, id, tstzrange(start_at, end_at) FROM work_requests WHERE id = ?
                """, worker, other);

        assertEquals("You already have work at this time", assertThrows(ApiException.class,
                () -> workRequestService.accept(worker, dispatch)).getMessage());
    }

    @Test
    void goingOnlineNeedsAProfileAndALocation() {
        Long empty = user(UserRole.WORKER);
        assertEquals(HttpStatus.CONFLICT, assertThrows(ApiException.class,
                () -> workerService.setPresence(empty, new PresenceRequest(true, LAT, LNG))).getStatus());

        Long worker = worker(mason, 10);
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ApiException.class,
                () -> workerService.setPresence(worker, new PresenceRequest(true, null, null))).getStatus());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class,
                () -> workerService.getHome(customer)).getStatus());
    }

    @Test
    void longAbsentWorkerGoesOffline() {
        Long worker = onlineWorker(mason, 1, 10);
        jdbc.update("UPDATE worker_profiles SET last_seen_at = NOW() - INTERVAL '2 hours' WHERE user_id = ?", worker);
        workRequestService.runMatching();
        assertEquals(false, workerService.getHome(worker).online());
    }

    @Test
    void workerSeesAndAppliesToAJobOnce() {
        Long worker = onlineWorker(mason, 1, 10);
        Long jobId = jobPost(0);

        assertEquals(jobId, workerService.getJobs(worker, null, false, 0).items().getFirst().id());
        assertEquals(jobId, workerService.getJobs(worker, mason, true, 0).items().getFirst().id());
        assertEquals(false, listsJob(worker, plumber, false, jobId));
        workerService.apply(worker, jobId);
        workerService.apply(worker, jobId);

        assertEquals(true, workerService.getJobs(worker, null, false, 0).items().getFirst().applied());
        assertEquals(false, listsJob(worker, null, true, jobId));
        assertEquals(1, workerService.getWork(worker).applications().size());
        jdbc.update("UPDATE job_posts SET status = 'FILLED' WHERE id = ?", jobId);
        assertThrows(ApiException.class, () -> workerService.apply(worker, jobId));
    }

    @Test
    void homeListsTheLatestJobFirstAndFindWorkTheNearest() {
        Long worker = onlineWorker(mason, 0, 10);
        Long near = jobPost(0);
        Long latest = jobPost(5);
        assertEquals(near, workerService.getJobs(worker, null, false, 0).items().getFirst().id());
        assertEquals(latest, workerService.getJobs(worker, null, true, 0).items().getFirst().id());
    }

    @Test
    void mapShowsNearbyJobsAtRoundedPointsAndMarksBusyAreas() {
        Long worker = onlineWorker(mason, 0, 10);
        Set<Long> near = Set.of(jobPost(0.3), jobPost(0.5), jobPost(0.7), jobPost(8));
        jobPost(25);

        JobMap map = workerService.getJobMap(worker, null, null);

        assertEquals(LAT, map.center().latitude(), 0.0001);
        assertEquals(near, map.jobs().stream().map(entry -> entry.job().id()).collect(Collectors.toSet()));
        for (MapJob entry : map.jobs()) {
            assertEquals(Math.rint(entry.latitude() / 0.005), entry.latitude() / 0.005, 0.0001);
        }
        assertEquals(1, map.hotZones().size());
        assertEquals(3, map.hotZones().getFirst().jobCount());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ApiException.class,
                () -> workerService.getJobMap(worker(mason, 10), null, null)).getStatus());
    }

    @Test
    void workerManagesOnlyOwnGigs() {
        Long worker = worker(mason, 10);
        Gig gig = workerService.createGig(worker, gig(mason, true));
        assertEquals(1, workerService.getOverview(worker).activeGigs());

        workerService.updateGig(worker, gig.id(), gig(plumber, false));
        assertEquals(plumber, workerService.getGigs(worker).getFirst().category().id());
        assertEquals(0, workerService.getOverview(worker).activeGigs());

        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class,
                () -> workerService.updateGig(worker(mason, 10), gig.id(), gig(mason, true))).getStatus());
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ApiException.class,
                () -> workerService.createGig(worker, gig(-1L, true))).getStatus());
        assertEquals(HttpStatus.PRECONDITION_FAILED, assertThrows(ApiException.class,
                () -> workerService.createGig(user(UserRole.WORKER), gig(mason, true))).getStatus());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ApiException.class,
                () -> workerService.createGig(customer, gig(mason, true))).getStatus());

        assertStatus(HttpStatus.NOT_FOUND, () -> workerService.deleteGig(worker(mason, 10), gig.id()));
        assertEquals(1, workerService.getGigs(worker).size());
        assertEquals(List.of(), workerService.deleteGig(worker, gig.id()));
        assertStatus(HttpStatus.NOT_FOUND, () -> workerService.deleteGig(worker, gig.id()));
    }

    @Test
    void chatOpensForBothSidesOnlyAfterConfirm() {
        Long worker = onlineWorker(mason, 1, 10);
        Long chat = request(customer, 1, 5);
        workRequestService.runMatching();
        workRequestService.accept(worker, workerService.getHome(worker).request().id());
        assertNoChat(() -> chatService.send(worker, chat, "Hello"));

        workRequestService.confirm(customer, chat);
        chatService.send(worker, chat, " Hello ");
        chatService.send(worker, chat, "I am coming");

        assertEquals(2, chatService.getChats(customer).getFirst().unread());
        assertEquals(0, chatService.getChats(worker).getFirst().unread());
        List<Message> seen = chatService.getMessages(customer, chat, null).items();
        assertEquals(List.of("Hello", "I am coming"), seen.stream().map(Message::body).toList());
        assertEquals(false, seen.getFirst().mine());
        // Only the worker has a public profile, and not while suspended.
        String profile = chatService.getMessages(customer, chat, null).workerUsername();
        assertEquals(worker, marketplaceService.getWorkerProfile(profile).workerId());
        assertNull(chatService.getMessages(worker, chat, null).workerUsername());
        jdbc.update("UPDATE users SET suspended_at = NOW() WHERE id = ?", worker);
        assertNull(chatService.getMessages(customer, chat, null).workerUsername());
        jdbc.update("UPDATE users SET suspended_at = NULL WHERE id = ?", worker);
        assertEquals(1, chatService.getMessages(customer, chat, seen.getLast().id()).items().size());
        assertEquals(0, chatService.markRead(customer, chat).getFirst().unread());

        Long stranger = user(UserRole.CUSTOMER);
        assertNoChat(() -> chatService.getMessages(stranger, chat, null));
        assertNoChat(() -> chatService.send(stranger, chat, "Hello"));
        assertNoChat(() -> chatService.markRead(stranger, chat));
        assertEquals(0, chatService.getChats(stranger).size());
    }

    @Test
    void aDeletedChatIsGoneOnlyForOneSideUntilSomeoneWritesAgain() {
        Long worker = worker(mason, 10);
        Long id = paidBooking(worker);
        // Also without any message.
        assertEquals(0, chatService.delete(customer, id).size());
        chatService.send(worker, id, "Hello");
        assertEquals(1, chatService.getChats(customer).getFirst().unread());

        assertEquals(0, chatService.delete(customer, id).size());
        assertEquals(0, chatService.getMessages(customer, id, null).items().size());
        assertEquals("Hello", chatService.getChats(worker).getFirst().lastMessage().body());
        assertEquals(1, chatService.getMessages(worker, id, null).items().size());

        chatService.send(worker, id, "Are you there?");
        assertEquals(1, chatService.getChats(customer).getFirst().unread());
        assertEquals(List.of("Are you there?"),
                chatService.getMessages(customer, id, null).items().stream().map(Message::body).toList());
        assertNoChat(() -> chatService.delete(user(UserRole.CUSTOMER), id));
    }

    @Test
    void messagesOfFinishedAndCancelledWorkCanOnlyBeRead() {
        Long worker = worker(mason, 10);
        Long id = paidBooking(worker);
        chatService.send(customer, id, "Hello");
        assertEquals(true, chatService.getMessages(worker, id, null).open());
        for (String end : List.of("COMPLETED", "CANCELLED")) {
            jdbc.update("UPDATE work_requests SET status = ? WHERE id = ?", end, id);

            for (Long side : List.of(customer, worker)) {
                assertEquals(0, chatService.getChats(side).size());
                var page = chatService.getMessages(side, id, null);
                assertEquals("Hello", page.items().getFirst().body());
                assertEquals(false, page.open());
                assertNotNull(page.otherName());
                assertStatus(HttpStatus.CONFLICT, () -> chatService.send(side, id, "Again"));
            }
            assertNoChat(() -> chatService.getMessages(user(UserRole.CUSTOMER), id, null));
        }
    }

    @Test
    void sendingTooFastIsStopped() {
        Long worker = onlineWorker(mason, 1, 10);
        Long chat = request(customer, 1, 5);
        workRequestService.runMatching();
        workRequestService.accept(worker, workerService.getHome(worker).request().id());
        workRequestService.confirm(customer, chat);
        for (int i = 0; i < ChatService.MAX_PER_MINUTE; i++) {
            chatService.send(customer, chat, "Hello");
        }
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, assertThrows(ApiException.class,
                () -> chatService.send(customer, chat, "Hello")).getStatus());
    }

    private static void assertNoChat(Executable action) {
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ApiException.class, action).getStatus());
    }

    private boolean listsJob(Long workerId, Long categoryId, boolean hideApplied, Long jobId) {
        return workerService.getJobs(workerId, categoryId, hideApplied, 0).items().stream()
                .anyMatch(job -> job.id().equals(jobId));
    }

    @Test
    void oneAdvanceConfirmsAllDaysAndStaysUntilTheLastIsCancelled() {
        Long worker = worker(mason, 10);
        List<Long> days = paidDays(worker, 1, 2, 3);
        assertEquals(1, count("advance_payments WHERE payer_id = ?", customer));
        assertEquals(Type.BOOKING_CONFIRMED, lastNotification(worker));
        assertEquals(3, marketplaceService.getBusyTimes(worker).size());
        workRequestService.getRequests(customer).forEach(day -> {
            assertEquals("CONFIRMED", day.status());
            assertEquals(3, day.sharedDays());
            assertNull(day.refund());
        });
        assertEquals(3, workRequestRepository.findReceipt(days.get(2)).days().size());

        // The last day has the advance. Without it the day before has it, and nobody gets money.
        assertAdvanceOn(days.get(2));
        workRequestService.cancelByWorker(worker, days.get(2), WORKER_WHY);
        assertAdvanceOn(days.get(1));
        workRequestService.cancel(customer, days.get(0), CUSTOMER_WHY);
        assertAdvanceOn(days.get(1));
        assertMoney("0", customer);
        assertMoney("0", worker);
        assertEquals(0, new BigDecimal("200").compareTo(day(days.get(1)).refund()));

        workRequestService.cancel(customer, days.get(1), CUSTOMER_WHY);
        assertMoney("200", customer);
        assertMoney("200", worker);
    }

    @Test
    void aWorkerWhoGivesUpTheLastSharedDayCostsTheCustomerNothing() {
        Long worker = worker(mason, 10);
        List<Long> days = paidDays(worker, 1, 2);
        workRequestService.cancel(customer, days.get(1), CUSTOMER_WHY);
        workRequestService.cancelByWorker(worker, days.get(0), WORKER_WHY);
        assertMoney("500", customer);
        assertMoney("0", worker);
    }

    @Test
    void theSharedAdvanceIsTakenOffTheBillOfTheLastDay() {
        Long worker = worker(mason, 10);
        List<Long> days = paidDays(worker, 1, 2);
        finish(worker, days.get(0));
        assertBill(0, "0", "800", day(days.get(0)).bill());
        assertMoney("0", worker);
        finish(worker, days.get(1));
        assertBill(0, "0", "300", day(days.get(1)).bill());
        assertMoney("500", worker);
        assertMoney("0", customer);
    }

    @Test
    void todayIsAskedOnItsOwnWhenSeveralDaysAreBooked() {
        Long worker = onlineWorker(mason, 1, 10);
        Long payable = workRequestService.createDays(customer, days(worker, "800", 2, 0, 1)).id();
        List<Details> requests = workRequestService.getRequests(customer);
        assertEquals(1, requests.stream().filter(day -> day.status().equals("REQUESTED") && day.sharedDays() == 0).count());
        assertEquals(2, requests.stream().filter(day -> day.status().equals("AWAITING_PAYMENT") && day.sharedDays() == 2).count());
        assertEquals("AWAITING_PAYMENT", day(payable).status());

        // Too late for all of them, so the money goes back.
        String tranId = startPayment(payable);
        endHold(worker);
        workRequestService.runMatching();
        gatewayConfirms("late", tranId, "500", "BDT");
        assertEquals(Result.REFUNDED, paymentService.complete(tranId, "late"));
        assertMoney("500", customer);
    }

    @Test
    void severalDaysNeedTheListedPriceAndDifferentFreeDays() {
        Long worker = worker(mason, 10);
        assertStatus(HttpStatus.BAD_REQUEST, () -> workRequestService.createDays(customer, days(worker, "700", 1, 2)));
        assertStatus(HttpStatus.BAD_REQUEST, () -> workRequestService.createDays(customer, days(worker, "800", 1, 1)));
        assertStatus(HttpStatus.BAD_REQUEST, () -> workRequestService.createDays(customer, days(worker, "800", 1, -1)));
        workRequestService.create(user(UserRole.CUSTOMER), booking(worker, 2, null, "800"));
        assertStatus(HttpStatus.CONFLICT, () -> workRequestService.createDays(customer, days(worker, "800", 1, 2)));
    }

    private BookDaysRequest days(Long worker, String amount, int first, int... others) {
        CreateWorkRequest work = booking(worker, first, null, amount);
        return new BookDaysRequest(work, Arrays.stream(others).mapToObj(day -> work.startAt().plusDays(day - first)).toList());
    }

    /** In the order of the days. */
    private List<Long> paidDays(Long worker, int first, int... others) {
        Long payable = workRequestService.createDays(customer, days(worker, "800", first, others)).id();
        String tranId = startPayment(payable);
        gatewayConfirms("val", tranId, "500", "BDT");
        assertEquals(Result.SUCCESS, paymentService.complete(tranId, "val"));
        assertEquals(Result.SUCCESS, paymentService.complete(tranId, "val"));
        return jdbc.queryForList("SELECT id FROM work_requests WHERE customer_id = ? ORDER BY start_at", Long.class, customer);
    }

    private Details day(Long id) {
        return workRequestService.getRequests(customer).stream().filter(day -> day.id().equals(id)).findFirst().orElseThrow();
    }

    private void finish(Long worker, Long id) {
        jdbc.update("UPDATE work_requests SET start_at = NOW() - INTERVAL '4 hours', end_at = NOW() WHERE id = ?", id);
        workRequestService.complete(worker, UserRole.WORKER, id);
        workRequestService.complete(customer, UserRole.CUSTOMER, id);
    }

    private void assertAdvanceOn(Long id) {
        assertEquals(id, jdbc.queryForObject(
                "SELECT request_id FROM advance_payments WHERE payer_id = ? AND status = 'PAID'", Long.class, customer));
    }

    private static GigRequest gig(Long categoryId, boolean active) {
        return new GigRequest(categoryId, "Wall work", null, new BigDecimal("900"), PriceUnit.DAILY, active);
    }

    private Long jobPost(double kmAway) {
        return jdbc.queryForObject("""
                INSERT INTO job_posts (customer_id, category_id, title, wage, job_area, job_location, start_at, end_at)
                VALUES (?, ?, 'Wall', 900, 'Area', ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
                        NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days')
                RETURNING id
                """, Long.class, customer, mason, LNG, LAT + kmAway * KM_IN_LAT);
    }

    /** In minutes, since a live request has to start today. */
    private Long request(Long customerId, int from, int to) {
        OffsetDateTime now = OffsetDateTime.now();
        return workRequestService.create(customerId, new CreateWorkRequest(
                null, null, mason, null, new BigDecimal("900"), "Area", "House 1", LAT, LNG,
                now.plusMinutes(from), now.plusMinutes(to))).id();
    }

    /** Not the listed price of the test workers, so they are asked. */
    private CreateWorkRequest booking(Long workerId, int daysAhead) {
        return booking(workerId, daysAhead, null, "900");
    }

    private CreateWorkRequest booking(Long workerId, int daysAhead, Long gigId, String amount) {
        OffsetDateTime start = OffsetDateTime.now().plusMinutes(1).plusDays(daysAhead);
        return new CreateWorkRequest(
                workerId, gigId, mason, null, new BigDecimal(amount), "Area", "House 1", LAT, LNG, start, start.plusHours(4));
    }

    private CreateJobRequest job(int workersNeeded, int daysAhead) {
        OffsetDateTime start = OffsetDateTime.now().plusMinutes(1).plusDays(daysAhead);
        return new CreateJobRequest(mason, "Wall", null, workersNeeded, new BigDecimal("900"), "Area", "House 1",
                LAT, LNG, start, start.plusHours(4));
    }

    private void accept(Long jobId, Long workerId) {
        Long application = jobPostService.getJob(customer, jobId).applicants().stream()
                .filter(applicant -> applicant.workerId().equals(workerId)).findFirst().orElseThrow().applicationId();
        jobPostService.accept(customer, jobId, application);
    }

    private Long paidBooking(Long worker) {
        Long id = workRequestService.create(customer, booking(worker, 1, null, "800")).id();
        String tranId = startPayment(id);
        gatewayConfirms("val", tranId, "500", "BDT");
        assertEquals(Result.SUCCESS, paymentService.complete(tranId, "val"));
        return id;
    }

    /** The only free worker takes it. */
    private Long confirmedLive(Long worker) {
        Long id = request(customer, 1, 5);
        workRequestService.runMatching();
        workRequestService.accept(worker, workerService.getHome(worker).request().id());
        workRequestService.confirm(customer, id);
        return id;
    }

    private void workedFor(Long requestId, int minutes) {
        jdbc.update("UPDATE work_requests SET work_started_at = NOW() - make_interval(mins => ?) WHERE id = ?", minutes, requestId);
    }

    private static void assertBill(int extraMinutes, String extra, String due, Bill bill) {
        assertEquals(extraMinutes, bill.extraMinutes());
        assertEquals(0, new BigDecimal(extra).compareTo(bill.extraAmount()));
        assertEquals(0, new BigDecimal(due).compareTo(bill.due()));
    }

    private void assertMoney(String expected, Long userId) {
        assertEquals(0, new BigDecimal(expected).compareTo(jdbc.queryForObject(
                "SELECT COALESCE(SUM(amount), 0) FROM payouts WHERE user_id = ?", BigDecimal.class, userId)));
    }

    private String startPayment(Long requestId) {
        when(gateway.openSession(any(), any(), any(), any(), any(), any())).thenReturn("https://pay");
        paymentService.start(customer, requestId);
        return jdbc.queryForObject("SELECT tran_id FROM advance_payments ORDER BY id DESC LIMIT 1", String.class);
    }

    private void gatewayConfirms(String valId, String tranId, String amount, String currency) {
        when(gateway.verify(valId)).thenReturn(Optional.of(
                new Verified(tranId, valId, new BigDecimal(amount), currency, "bank", "VISA", false)));
    }

    private void rate(Long workerId, int rating) {
        Long reviewer = user(UserRole.CUSTOMER);
        Long booking = workRequestService.create(reviewer, booking(workerId, 1)).id();
        jdbc.update("INSERT INTO reviews (request_id, reviewer_id, reviewee_id, rating) VALUES (?, ?, ?, ?)",
                booking, reviewer, workerId, rating);
    }

    /** Finished or cancelled by the worker. */
    private void pastWork(Long workerId, String status, int count) {
        // Not the customer of the test, who may only make a few requests an hour.
        Long other = user(UserRole.CUSTOMER);
        for (int i = 0; i < count; i++) {
            Long id = jdbc.queryForObject("""
                    INSERT INTO work_requests (kind, status, assigned_worker_id, customer_id, category_id, offer_amount,
                                               job_area, job_address, job_location, start_at, end_at, search_expires_at)
                    VALUES ('DIRECT', ?, ?, ?, ?, 900, 'Area', 'House 1', ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography,
                            NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day', NOW())
                    RETURNING id
                    """, Long.class, status, workerId, other, mason, LNG, LAT);
            jdbc.update("INSERT INTO work_request_history (request_id, from_status, to_status, actor_id) VALUES (?, 'CONFIRMED', ?, ?)",
                    id, status, workerId);
        }
    }

    private void endResponseTime() {
        jdbc.update("UPDATE work_request_dispatches SET expires_at = NOW() - INTERVAL '1 second' WHERE status = 'PENDING'");
        workRequestService.runMatching();
    }

    private void endHold(Long workerId) {
        jdbc.update("UPDATE work_requests SET hold_expires_at = NOW() - INTERVAL '1 second' WHERE assigned_worker_id = ?",
                workerId);
    }

    @Test
    void accountWithoutFinishedWorkIsDeletedCompletely() {
        Long worker = onlineWorker(mason, 1, 10);
        Long asked = workRequestService.create(customer, booking(worker, 0)).id();
        Long jobId = jobPost(0);
        workerService.apply(worker, jobId);

        // The customer who waits hears of it, and the worker whose application is gone too.
        accountService.delete(worker);
        assertEquals(Type.WORKER_DECLINED, lastNotification(customer));
        assertEquals("DECLINED", workRequestService.getRequests(customer).getFirst().status());
        assertEquals(0, jobPostService.getJob(customer, jobId).applicants().size());

        Long applicant = worker(mason, 10);
        workerService.apply(applicant, jobId);
        accountService.delete(customer);
        assertEquals(Type.APPLICATION_REJECTED, lastNotification(applicant));
        assertEquals(0, count("users WHERE id = ?", customer));
        assertEquals(0, count("work_requests WHERE id = ?", asked));
        assertEquals(0, count("job_posts WHERE id = ?", jobId));
    }

    @Test
    void deletedAccountLeavesOnlyNamelessFinishedWork() {
        Long worker = onlineWorker(mason, 1, 10);
        jdbc.update("UPDATE users SET bkash_number = '01711000000' WHERE id = ?", worker);
        Long id = paidBooking(worker);
        chatService.send(customer, id, "My secret");
        assertStatus(HttpStatus.CONFLICT, () -> accountService.delete(customer));
        assertStatus(HttpStatus.CONFLICT, () -> accountService.delete(worker));

        jdbc.update("UPDATE work_requests SET start_at = NOW() - INTERVAL '4 hours', end_at = NOW() WHERE id = ?", id);
        workRequestService.complete(worker, UserRole.WORKER, id);
        workRequestService.complete(customer, UserRole.CUSTOMER, id);
        reviewService.create(customer, new CreateReview(id, 5, "Good"));
        String email = jdbc.queryForObject("SELECT email FROM users WHERE id = ?", String.class, customer);

        accountService.delete(customer);
        assertEquals(0, count("users WHERE email = ?", email));
        assertEquals(1, count("users WHERE id = ? AND NOT is_active AND phone IS NULL AND location IS NULL AND password_hash = ''", customer));
        assertEquals(0, count("chat_messages WHERE sender_id = ?", customer));
        assertEquals(0, count("notifications WHERE user_id = ?", customer));
        // The worker keeps the finished work and the stars, and the payment stays on record.
        assertEquals(AccountRepository.DELETED_NAME, workerService.getWork(worker).requests().getFirst().customerName());
        assertEquals(1, count("reviews WHERE reviewee_id = ? AND rating = 5 AND comment IS NULL", worker));
        assertEquals(1, count("advance_payments WHERE request_id = ? AND status = 'PAID'", id));
        assertEquals(0, count("work_requests WHERE id = ? AND job_address = 'House 1'", id));
        assertEquals(0, reviewService.getPending(worker).size());

        accountService.delete(worker);
        assertEquals(1, count("users WHERE id = ? AND NOT is_active AND phone IS NULL AND bkash_number IS NULL", worker));
        assertEquals(0, count("payouts WHERE bkash_number IS NOT NULL AND user_id = ?", worker));
        assertEquals(0, count("worker_skills WHERE worker_id = ?", worker));
    }

    @Test
    void accountStaysWhileMoneyIsWaiting() {
        Long worker = worker(mason, 10);
        workRequestService.cancel(customer, paidBooking(worker), CUSTOMER_WHY);
        assertStatus(HttpStatus.PRECONDITION_FAILED, () -> accountService.delete(customer));
        assertStatus(HttpStatus.PRECONDITION_FAILED, () -> accountService.delete(worker));
    }

    @Test
    void emailOfADeletedAccountCanSignUpAgain() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = confirmedLive(worker);
        workedFor(id, 60);
        workRequestService.complete(worker, UserRole.WORKER, id);
        workRequestService.complete(customer, UserRole.CUSTOMER, id);
        // One leaves a nameless row behind, the other nothing.
        for (Long gone : List.of(customer, user(UserRole.CUSTOMER))) {
            String email = userRepository.findById(gone).orElseThrow().getEmail();
            SignupRequest again = new SignupRequest("New Name", email, "pass1234", UserRole.CUSTOMER);
            assertStatus(HttpStatus.CONFLICT, () -> authService.signup(again));
            accountService.delete(gone);
            entityManager.clear();
            assertEquals(email, authService.signup(again).email());
        }
    }

    @Test
    void usernameCanBeChangedToAFreeOne() {
        Long worker = worker(mason, 10);
        Long other = worker(mason, 10);
        String name = "w" + UUID.randomUUID().toString().substring(24);
        profileService.updateProfile(worker, new UpdateProfileRequest("Test Worker", null, null, name));
        assertEquals(worker, marketplaceService.getWorkerProfile(name).workerId());

        assertStatus(HttpStatus.UNPROCESSABLE_CONTENT, () -> profileService.updateProfile(
                other, new UpdateProfileRequest("Test Worker", null, null, name)));
        // Saving the form again with the own name is fine, and the number is not a link.
        profileService.updateProfile(worker, new UpdateProfileRequest("Test Worker", null, null, name));
        assertStatus(HttpStatus.NOT_FOUND, () -> marketplaceService.getWorkerProfile(worker.toString()));
    }

    @Test
    void silenceConfirmsTheCompletionAfterTwelveHours() {
        Long worker = onlineWorker(mason, 1, 10);
        Long id = confirmedLive(worker);
        workedFor(id, 60);
        workRequestService.complete(worker, UserRole.WORKER, id);
        submittedAgo(id, "11 hours 59 minutes");
        workRequestService.completeUnanswered();
        assertEquals("CONFIRMED", workRequestService.getRequests(customer).getFirst().status());

        // An answer stops the clock.
        workRequestService.rejectCompletion(customer, UserRole.CUSTOMER, id);
        workRequestService.completeUnanswered();
        assertEquals("CONFIRMED", workRequestService.getRequests(customer).getFirst().status());

        workRequestService.complete(customer, UserRole.CUSTOMER, id);
        submittedAgo(id, "12 hours");
        workRequestService.completeUnanswered();
        assertEquals("COMPLETED", workRequestService.getRequests(customer).getFirst().status());
        assertEquals(Type.WORK_COMPLETED, lastNotification(customer));
        assertEquals(Type.WORK_COMPLETED, lastNotification(worker));
        assertEquals(0, marketplaceService.getBusyTimes(worker).size());
        accountService.delete(worker);
    }

    private void submittedAgo(Long requestId, String time) {
        jdbc.update("UPDATE work_requests SET completion_submitted_at = NOW() - ?::interval WHERE id = ?", time, requestId);
    }

    private String usernameOf(Long userId) {
        return userRepository.findById(userId).orElseThrow().getUsername();
    }

    private int count(String from, Object id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + from, Integer.class, id);
    }

    @Test
    void passwordResetLinkWorksOnceAndSignsOutEverywhere() {
        User user = userRepository.findById(customer).orElseThrow();
        String session = tokenService.createRefreshToken(customer);
        // Nothing tells the caller that this account does not exist.
        authService.sendPasswordReset("nobody-" + user.getEmail());
        verify(emailService, never()).sendPasswordReset(any(), any(), any(), anyLong());

        authService.sendPasswordReset(user.getEmail());
        authService.sendPasswordReset(user.getEmail());
        ArgumentCaptor<String> links = ArgumentCaptor.forClass(String.class);
        verify(emailService, times(2)).sendPasswordReset(eq(user.getEmail()), any(), links.capture(), anyLong());
        String replaced = links.getAllValues().getFirst();
        String token = links.getAllValues().getLast();
        assertStatus(HttpStatus.GONE, () -> authService.resetPassword(replaced, "new-secret"));

        authService.resetPassword(token, "new-secret");
        assertEquals(true, passwordHasher.matches("new-secret", user.getPasswordHash()));
        assertStatus(HttpStatus.UNAUTHORIZED, () -> tokenService.refreshAccessToken(session));
        assertStatus(HttpStatus.GONE, () -> authService.resetPassword(token, "other-secret"));

        authService.sendPasswordReset(user.getEmail());
        verify(emailService, times(3)).sendPasswordReset(any(), any(), links.capture(), anyLong());
        jdbc.update("UPDATE password_reset_tokens SET expires_at = NOW() - INTERVAL '1 minute' WHERE user_id = ?", customer);
        assertStatus(HttpStatus.GONE, () -> authService.resetPassword(links.getValue(), "late-secret"));
    }

    private Type lastNotification(Long userId) {
        return notificationService.getLatest(userId).items().getFirst().type();
    }

    private static void assertStatus(HttpStatus expected, Executable action) {
        assertEquals(expected, assertThrows(ApiException.class, action).getStatus());
    }

    private Long onlineWorker(Long categoryId, double kmAway, int radiusKm) {
        Long id = worker(categoryId, radiusKm);
        workerService.setPresence(id, new PresenceRequest(true, LAT + kmAway * KM_IN_LAT, LNG));
        return id;
    }

    private Long worker(Long categoryId, int radiusKm) {
        Long id = user(UserRole.WORKER);
        String phone = "0" + (long) (Math.random() * 1e12);
        workerService.updateAccount(id, new UpdateWorkerRequest(
                new UpdateProfileRequest("Test Worker", phone, null, null), Set.of(categoryId), new BigDecimal("800"), 2, radiusKm));
        // The matching SQL does not see changes that JPA still holds back.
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
        return userRepository.saveAndFlush(user).getId();
    }

    private Long categoryId(String name) {
        return jdbc.queryForObject("SELECT id FROM categories WHERE name = ? AND domain = 'LABOR'", Long.class, name);
    }
}
