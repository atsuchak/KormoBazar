package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.CancelRequest.Reason;
import com.kormobazar.dto.MachineDtos.Condition;
import com.kormobazar.dto.MachineDtos.Machine;
import com.kormobazar.dto.MachineDtos.RentRequest;
import com.kormobazar.dto.MachineDtos.RentUnit;
import com.kormobazar.dto.MachineDtos.Rental;
import com.kormobazar.dto.MachineDtos.SaveMachine;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.UserRepository;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

/** Runs the rental SQL against the real database. Every test is rolled back. */
@SpringBootTest
@Transactional
class MachineRentalTest {

    // Far from Bangladesh, so real machines in a shared database never match.
    private static final double LAT = -45.0;
    private static final double LNG = -140.0;
    private static final double KM_IN_LAT = 1 / 111.2;
    private static final ZoneId BANGLADESH = ZoneId.of("Asia/Dhaka");
    private static final String PHOTO = "data:image/jpeg;base64,/9j/2Q==";
    private static final List<String> CAMERA = List.of(PHOTO, PHOTO, PHOTO, PHOTO);
    private static final CancelRequest OWNER_WHY = new CancelRequest(Reason.MACHINE_BROKEN, null);
    private static final CancelRequest RENTER_WHY = new CancelRequest(Reason.RENT_NOT_NEEDED, null);

    @Autowired
    private MachineService machineService;
    @Autowired
    private ChatService chatService;
    @Autowired
    private AccountService accountService;
    @Autowired
    private NotificationService notificationService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private JdbcTemplate jdbc;
    // Tests must never send a real email.
    @MockitoBean
    private ResendEmailService emailService;

    private Long category;
    private Long owner;
    private Long renter;

    @BeforeEach
    void setUp() {
        category = jdbc.queryForObject("SELECT id FROM categories WHERE name = 'Tools' AND domain = 'MACHINERY'", Long.class);
        owner = user(UserRole.WORKER);
        renter = user(UserRole.CUSTOMER);
    }

    @Test
    void customersAndWorkersRentOutButOnlyCustomersRent() {
        Machine drill = post(owner, 0);
        Machine pump = post(renter, 0);
        assertEquals(2, rent(user(UserRole.CUSTOMER), pump, 1, 2).units());
        assertStatus(HttpStatus.FORBIDDEN, () -> rent(user(UserRole.WORKER), drill, 1, 1));
        assertStatus(HttpStatus.FORBIDDEN, () -> rent(renter, pump, 1, 1));
    }

    @Test
    void ownerNeedsAPhoneNumber() {
        userRepository.findById(owner).orElseThrow().setPhone(null);
        assertStatus(HttpStatus.PRECONDITION_FAILED, () -> post(owner, 0));
    }

    @Test
    void searchShowsMachinesWithin20KmNearestFirst() {
        Machine far = post(owner, 12);
        Machine near = post(owner, 3);
        Machine tooFar = post(owner, 21);
        List<Long> found = search(renter);
        assertEquals(List.of(near.id(), far.id()), found);
        assertEquals(3.0, machineService.get(renter, near.id()).distanceKm(), 0.1);

        // Own machines are not for rent, and guests see all places.
        assertFalse(search(owner).contains(near.id()));
        assertTrue(machineService.search(null, "test drill", category, 0).items().stream()
                .anyMatch(machine -> machine.id().equals(tooFar.id())));
        // The house part of an address stays private.
        assertTrue(machineService.search(renter, "house 7", null, 0).items().isEmpty());
        assertNull(machineService.get(renter, near.id()).place());
        assertNotNull(machineService.get(owner, near.id()).place());
    }

    @Test
    void everyCancelledRentalOfTheOwnerShrinksTheRadius() {
        Machine edge = post(owner, 19.5);
        Machine near = post(owner, 1);
        assertTrue(search(renter).contains(edge.id()));
        cancelAsOwner(near);
        assertEquals(19, machineService.getOwn(owner).radiusKm());
        assertEquals(List.of(near.id()), search(renter));

        // Declining and a cancel by the renter change nothing.
        machineService.decline(owner, rent(renter, near, 1, 1).id());
        Long id = rent(renter, near, 1, 1).id();
        machineService.accept(owner, id);
        assertStatus(HttpStatus.BAD_REQUEST, () -> machineService.cancel(renter, id, OWNER_WHY));
        machineService.cancel(renter, id, RENTER_WHY);
        assertEquals(19, machineService.getOwn(owner).radiusKm());

        for (int i = 0; i < 9; i++) {
            cancelAsOwner(near);
        }
        assertEquals(10, machineService.getOwn(owner).radiusKm());
        assertFalse(machineService.getOwn(owner).blocked());
        assertEquals(List.of(near.id()), search(renter));

        Long open = rent(user(UserRole.CUSTOMER), near, 5, 1).id();
        cancelAsOwner(near);
        assertTrue(machineService.getOwn(owner).blocked());
        assertTrue(search(renter).isEmpty());
        assertStatus(HttpStatus.NOT_FOUND, () -> rent(renter, near, 1, 1));
        assertStatus(HttpStatus.LOCKED, () -> post(owner, 0));
        assertStatus(HttpStatus.LOCKED, () -> machineService.accept(owner, open));
    }

    @Test
    void priceCountsTheOperatorOnlyWhenChosen() {
        Machine machine = post(owner, 0);
        Rental without = rent(renter, machine, 1, 3);
        assertEquals(0, new BigDecimal("1500").compareTo(without.listedPrice()));
        assertNull(without.operatorFee());
        Rental with = machineService.rent(user(UserRole.CUSTOMER), machine.id(), request(1, 3, true, "1000"));
        assertEquals(0, new BigDecimal("2400").compareTo(with.listedPrice()));
        assertEquals(0, new BigDecimal("1000").compareTo(with.price()));

        assertStatus(HttpStatus.UNPROCESSABLE_CONTENT,
                () -> machineService.rent(user(UserRole.CUSTOMER), machine.id(), request(1, 3, false, "1501")));
        Machine alone = machineService.create(owner, machine("Alone", 0, RentUnit.DAILY, null, List.of(PHOTO)));
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> machineService.rent(renter, alone.id(), request(1, 1, true, "500")));
    }

    @Test
    void contactOpensAfterTheDepositIsPaid() {
        Machine machine = post(owner, 0);
        Rental asked = rent(renter, machine, 1, 2);
        assertEquals("REQUESTED", asked.status());
        assertNull(asked.otherPhone());
        assertNull(asked.place());
        assertEquals(Type.RENT_REQUESTED, latest(owner));
        assertStatus(HttpStatus.GONE, () -> machineService.accept(renter, asked.id()));
        assertStatus(HttpStatus.NOT_FOUND, () -> machineService.getRental(user(UserRole.CUSTOMER), asked.id()));

        assertNull(machineService.accept(owner, asked.id()).otherPhone());
        assertEquals(Type.RENT_ACCEPTED, latest(renter));
        assertEquals("AWAITING_PAYMENT", machineService.getRental(renter, asked.id()).status());
        assertTrue(machineService.confirmPaid(asked.id(), renter));
        assertFalse(machineService.confirmPaid(asked.id(), renter));
        assertEquals(Type.RENT_CONFIRMED, latest(owner));
        Rental confirmed = machineService.getRental(renter, asked.id());
        assertEquals("CONFIRMED", confirmed.status());
        assertNotNull(confirmed.otherPhone());
        assertNotNull(confirmed.place());
        assertStatus(HttpStatus.GONE, () -> machineService.decline(owner, asked.id()));
    }

    @Test
    void aMachineCannotBeRentedTwiceForTheSameDay() {
        Machine machine = post(owner, 0);
        Long other = user(UserRole.CUSTOMER);
        Long third = user(UserRole.CUSTOMER);
        Rental first = rent(renter, machine, 1, 3);
        Rental overlapping = rent(other, machine, 3, 2);
        Rental after = rent(third, machine, 4, 1);
        machineService.accept(owner, first.id());

        assertEquals("DECLINED", machineService.getRental(other, overlapping.id()).status());
        assertEquals(Type.RENT_DECLINED, latest(other));
        // The next day is free, the days of a rental end at midnight.
        assertEquals("AWAITING_PAYMENT", machineService.accept(owner, after.id()).status());
        assertStatus(HttpStatus.CONFLICT, () -> rent(other, machine, 2, 1));
        assertEquals(2, machineService.getBusyTimes(machine.id()).size());

        machineService.cancel(renter, first.id(), RENTER_WHY);
        assertEquals(Type.RENT_CANCELLED, latest(owner));
        assertEquals("REQUESTED", rent(other, machine, 2, 1).status());
    }

    @Test
    void daysStartAtMidnightInBangladeshAndHoursAsAsked() {
        Machine daily = post(owner, 0);
        Rental today = rent(renter, daily, 0, 1);
        OffsetDateTime midnight = LocalDate.now(BANGLADESH).atStartOfDay(BANGLADESH).toOffsetDateTime();
        assertTrue(today.startAt().isEqual(midnight));
        assertTrue(today.endAt().isEqual(midnight.plusDays(1)));
        assertFalse(today.answerBy().isAfter(today.endAt()));
        assertStatus(HttpStatus.BAD_REQUEST, () -> rent(user(UserRole.CUSTOMER), daily, -1, 1));
        assertStatus(HttpStatus.BAD_REQUEST, () -> rent(user(UserRole.CUSTOMER), daily, 61, 1));

        Machine hourly = machineService.create(owner, machine("Hourly", 0, RentUnit.HOURLY, null, List.of(PHOTO)));
        OffsetDateTime start = OffsetDateTime.now().plusHours(2);
        Rental hours = machineService.rent(
                renter, hourly.id(), new RentRequest(start, 4, false, new BigDecimal("2000"), null));
        assertEquals(Duration.ofHours(4), Duration.between(hours.startAt(), hours.endAt()));
        assertStatus(HttpStatus.BAD_REQUEST, () -> machineService.rent(user(UserRole.CUSTOMER), hourly.id(),
                new RentRequest(start, 25, false, new BigDecimal("2000"), null)));
        assertStatus(HttpStatus.BAD_REQUEST, () -> machineService.rent(user(UserRole.CUSTOMER), hourly.id(),
                new RentRequest(OffsetDateTime.now().minusHours(1), 2, false, new BigDecimal("500"), null)));
    }

    @Test
    void unansweredRequestsExpire() {
        Rental asked = rent(renter, post(owner, 0), 1, 1);
        jdbc.update("UPDATE machine_rentals SET answer_by = NOW() - INTERVAL '1 minute' WHERE id = ?", asked.id());
        assertStatus(HttpStatus.GONE, () -> machineService.accept(owner, asked.id()));
        machineService.followClock();
        assertEquals("EXPIRED", machineService.getRental(renter, asked.id()).status());
        assertEquals(Type.RENT_EXPIRED, latest(renter));
    }

    @Test
    void photosCanBeKeptAddedAndReordered() {
        Machine machine = machineService.create(owner, machine("Photos", 0, RentUnit.DAILY, null, List.of(PHOTO, PHOTO)));
        UUID second = machine.photos().get(1);
        List<UUID> photos = machineService.update(owner, machine.id(),
                machine("Photos", 0, RentUnit.HOURLY, "50", List.of(second.toString(), PHOTO))).photos();
        assertEquals(2, photos.size());
        assertEquals(second, photos.getFirst());
        assertStatus(HttpStatus.NOT_FOUND, () -> machineService.getPhoto(machine.photos().getFirst()));

        String png = "data:image/jpeg;base64,iVBORw0KGgo=";
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> machineService.create(owner, machine("Bad", 0, RentUnit.DAILY, null, List.of(png))));
        UUID foreign = post(renter, 0).photos().getFirst();
        assertStatus(HttpStatus.BAD_REQUEST, () -> machineService.update(owner, machine.id(),
                machine("Photos", 0, RentUnit.DAILY, null, List.of(foreign.toString()))));
        assertStatus(HttpStatus.NOT_FOUND, () -> machineService.update(renter, machine.id(),
                machine("Mine now", 0, RentUnit.DAILY, null, List.of(PHOTO))));
    }

    @Test
    void aBookedMachineCannotBeRemoved() {
        Machine machine = post(owner, 0);
        Rental booked = rent(renter, machine, 1, 1);
        machineService.accept(owner, booked.id());
        Long other = user(UserRole.CUSTOMER);
        Rental waiting = rent(other, machine, 5, 1);
        assertStatus(HttpStatus.CONFLICT, () -> machineService.remove(owner, machine.id()));
        machineService.cancel(renter, booked.id(), RENTER_WHY);
        machineService.remove(owner, machine.id());
        assertEquals("DECLINED", machineService.getRental(other, waiting.id()).status());
        assertStatus(HttpStatus.NOT_FOUND, () -> machineService.get(owner, machine.id()));
    }

    @Test
    void accountWithARentalCanOnlyBeDeletedAfterwards() {
        Machine machine = post(owner, 0);
        Rental booked = rent(renter, machine, 1, 1);
        machineService.accept(owner, booked.id());
        Long other = user(UserRole.CUSTOMER);
        rent(other, machine, 5, 1);
        assertStatus(HttpStatus.CONFLICT, () -> accountService.delete(owner));
        assertStatus(HttpStatus.CONFLICT, () -> accountService.delete(renter));

        jdbc.update("""
                UPDATE machine_rentals SET start_at = NOW() - INTERVAL '2 days', end_at = NOW() - INTERVAL '1 day',
                       status = 'COMPLETED' WHERE id = ?
                """, booked.id());
        accountService.delete(owner);
        assertEquals(Type.RENT_DECLINED, latest(other));
        // The renter keeps the record, without the place of the owner.
        Rental kept = machineService.getRental(renter, booked.id());
        assertNull(kept.place());
        assertNull(kept.otherPhone());
        assertNull(kept.photo());
        assertTrue(search(renter).isEmpty());
        accountService.delete(renter);
    }

    @Test
    void chatOpensWithTheRentalAndStaysApartFromWork() {
        Rental asked = rent(renter, post(owner, 0), 1, 1);
        Long chat = -asked.id();
        assertStatus(HttpStatus.NOT_FOUND, () -> chatService.send(renter, chat, "Hello"));
        machineService.accept(owner, asked.id());
        assertStatus(HttpStatus.NOT_FOUND, () -> chatService.send(renter, chat, "Hello"));
        machineService.confirmPaid(asked.id(), renter);
        chatService.send(renter, chat, "When can I come?");
        assertEquals("Test drill", chatService.getChats(owner).getFirst().machineName());
        assertEquals(chat, chatService.getChats(owner).getFirst().id());
        assertTrue(asked.startAt().isEqual(chatService.getChats(owner).getFirst().startAt()));
        assertEquals(1, chatService.getChats(owner).getFirst().unread());
        assertEquals(0, chatService.markRead(owner, chat).getFirst().unread());
        assertEquals("When can I come?", chatService.getMessages(owner, chat, null).items().getFirst().body());
        assertStatus(HttpStatus.NOT_FOUND, () -> chatService.getMessages(user(UserRole.CUSTOMER), chat, null));
        assertStatus(HttpStatus.NOT_FOUND, () -> chatService.send(renter, asked.id(), "Not a work request"));
        assertTrue(chatService.delete(renter, chat).isEmpty());
        assertTrue(chatService.getMessages(renter, chat, null).items().isEmpty());
        assertEquals(1, chatService.getChats(owner).size());
        machineService.cancel(renter, asked.id(), RENTER_WHY);
        assertTrue(chatService.getChats(owner).isEmpty());
        assertStatus(HttpStatus.CONFLICT, () -> chatService.send(owner, chat, "Hello"));
        assertEquals("When can I come?", chatService.getMessages(owner, chat, null).items().getFirst().body());
        assertEquals(false, chatService.getMessages(renter, chat, null).open());
        assertStatus(HttpStatus.NOT_FOUND, () -> chatService.getMessages(user(UserRole.CUSTOMER), chat, null));
    }

    @Test
    void bothSidesAgreeToHandoverAndReturn() {
        Machine machine = post(owner, 0);
        Long early = confirmed(machine, 1, 1);
        assertFalse(machineService.getRental(owner, early).canHandOver());
        assertStatus(HttpStatus.GONE, () -> machineService.handOver(owner, early, CAMERA));

        Long id = confirmed(machine, 0, 1);
        assertStatus(HttpStatus.GONE, () -> machineService.handOver(renterOf(id), id, CAMERA));
        String saved = machine.photos().getFirst().toString();
        assertStatus(HttpStatus.BAD_REQUEST,
                () -> machineService.handOver(owner, id, List.of(PHOTO, PHOTO, PHOTO, saved)));
        assertEquals(4, machineService.handOver(owner, id, CAMERA).handoverPhotos().size());
        Long customer = renterOf(id);
        assertEquals(Type.RENT_HANDOVER, latest(customer));
        UUID photo = machineService.getRental(customer, id).handoverPhotos().getFirst();
        assertEquals(4, machineService.getRentalPhoto(customer, id, photo).length);
        assertStatus(HttpStatus.NOT_FOUND, () -> machineService.getRentalPhoto(user(UserRole.CUSTOMER), id, photo));
        assertStatus(HttpStatus.GONE, () -> machineService.answerHandover(owner, id, true));
        assertStatus(HttpStatus.GONE, () -> machineService.cancel(customer, id, RENTER_WHY));

        assertEquals("CONFIRMED", machineService.answerHandover(customer, id, false).status());
        machineService.handOver(owner, id, CAMERA);
        assertEquals("IN_USE", machineService.answerHandover(customer, id, true).status());
        assertStatus(HttpStatus.CONFLICT, () -> machineService.remove(owner, machine.id()));
        assertStatus(HttpStatus.CONFLICT, () -> rent(user(UserRole.CUSTOMER), machine, 0, 1));

        assertStatus(HttpStatus.GONE, () -> machineService.giveBack(owner, id, CAMERA));
        Rental back = machineService.giveBack(customer, id, CAMERA);
        assertEquals(0, back.lateUnits());
        assertEquals(0, back.lateFine().signum());
        assertStatus(HttpStatus.GONE, () -> machineService.answerReturn(customer, id, true));
        assertEquals("IN_USE", machineService.answerReturn(owner, id, false).status());
        machineService.giveBack(customer, id, CAMERA);
        assertStatus(HttpStatus.GONE, () -> machineService.rate(customer, id, 5));
        assertEquals("COMPLETED", machineService.answerReturn(owner, id, true).status());

        // Ratings only count for machines, one from each side.
        assertTrue(machineService.rate(customer, id, 4).rated());
        assertStatus(HttpStatus.GONE, () -> machineService.rate(customer, id, 1));
        machineService.rate(owner, id, 2);
        assertEquals(4.0, machineService.get(customer, machine.id()).rating());
        assertEquals(1, machineService.get(customer, machine.id()).ratings());
        assertEquals(2.0, machineService.getRental(owner, id).otherRating());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM reviews WHERE reviewee_id = ?", Integer.class, owner));
        // Given back early, so the day is free again.
        assertEquals("REQUESTED", rent(user(UserRole.CUSTOMER), machine, 0, 1).status());
    }

    @Test
    void lateReturnCostsTheDailyPriceAndOneFine() {
        Machine machine = post(owner, 0);
        Rental asked = machineService.rent(renter, machine.id(), request(0, 3, false, "1200"));
        machineService.accept(owner, asked.id());
        machineService.confirmPaid(asked.id(), renter);
        machineService.handOver(owner, asked.id(), CAMERA);
        machineService.answerHandover(renter, asked.id(), true);
        // Two days have started since the end.
        jdbc.update("UPDATE machine_rentals SET start_at = NOW() - INTERVAL '4 days 2 hours', end_at = NOW() - INTERVAL '1 day 2 hours' WHERE id = ?",
                asked.id());
        machineService.followClock();
        assertEquals(Type.RENT_OVERDUE, latest(renter));
        assertEquals(Type.RENT_OVERDUE, latest(owner));
        assertEquals(2, machineService.getRental(renter, asked.id()).lateUnits());
        // Still out, so today is taken and the next renter cannot get it yet.
        assertStatus(HttpStatus.CONFLICT, () -> rent(user(UserRole.CUSTOMER), machine, 0, 1));
        assertFalse(machineService.getBusyTimes(machine.id()).isEmpty());

        machineService.giveBack(renter, asked.id(), CAMERA);
        jdbc.update("UPDATE machine_rentals SET return_submitted_at = NOW() - INTERVAL '13 hours' WHERE id = ?", asked.id());
        machineService.followClock();
        Rental done = machineService.getRental(owner, asked.id());
        assertEquals("COMPLETED", done.status());
        // 13 hours earlier only one day had started.
        assertEquals(1, done.lateUnits());
        assertEquals(0, new BigDecimal("400").compareTo(done.lateFee()));
        assertEquals(0, new BigDecimal("100").compareTo(done.lateFine()));
    }

    @Test
    void noShowCountsAgainstTheSideThatDidNotCome() {
        Machine machine = post(owner, 0);
        Long id = confirmed(machine, 0, 1);
        Long customer = renterOf(id);
        assertStatus(HttpStatus.GONE, () -> machineService.reportNoShow(customer, id));
        dayAgo(id);
        assertEquals("CANCELLED", machineService.reportNoShow(customer, id).status());
        assertEquals(Type.RENT_NO_SHOW, latest(owner));
        assertEquals(19, machineService.getOwn(owner).radiusKm());

        Long second = confirmed(machine, 0, 1);
        dayAgo(second);
        machineService.reportNoShow(owner, second);
        assertEquals(Type.RENT_NO_SHOW, latest(renterOf(second)));
        assertEquals(19, machineService.getOwn(owner).radiusKm());

        // Nobody did anything, so nobody is blamed.
        Long forgotten = confirmed(machine, 0, 1);
        dayAgo(forgotten);
        machineService.followClock();
        assertEquals("CONFIRMED", machineService.getRental(owner, forgotten).status());
        jdbc.update("UPDATE machine_rentals SET start_at = NOW() - INTERVAL '3 days', end_at = NOW() - INTERVAL '2 days' WHERE id = ?", forgotten);
        machineService.followClock();
        assertEquals("CANCELLED", machineService.getRental(owner, forgotten).status());
        assertEquals(19, machineService.getOwn(owner).radiusKm());
    }

    private Long confirmed(Machine machine, int inDays, int days) {
        Long id = rent(user(UserRole.CUSTOMER), machine, inDays, days).id();
        machineService.accept(owner, id);
        machineService.confirmPaid(id, renterOf(id));
        return id;
    }

    private Long renterOf(Long rentalId) {
        return jdbc.queryForObject("SELECT customer_id FROM machine_rentals WHERE id = ?", Long.class, rentalId);
    }

    private void dayAgo(Long rentalId) {
        jdbc.update("""
                UPDATE machine_rentals SET start_at = NOW() - INTERVAL '25 hours', end_at = NOW() - INTERVAL '1 hour' WHERE id = ?
                """, rentalId);
    }

    private void cancelAsOwner(Machine machine) {
        // A new renter each time, since requests per hour are limited.
        Long id = rent(user(UserRole.CUSTOMER), machine, 1, 1).id();
        machineService.accept(owner, id);
        machineService.confirmPaid(id, renterOf(id));
        machineService.cancel(owner, id, OWNER_WHY);
    }

    private Machine post(Long ownerId, double km) {
        return machineService.create(ownerId, machine("Test drill", km, RentUnit.DAILY, "300", List.of(PHOTO)));
    }

    private SaveMachine machine(String name, double km, RentUnit unit, String operatorFee, List<String> photos) {
        return new SaveMachine(category, name, Condition.GOOD, unit, new BigDecimal("500"),
                operatorFee == null ? null : new BigDecimal(operatorFee), null,
                "House 7, Road 2, Testpur, Farcity", LAT + km * KM_IN_LAT, LNG, new ArrayList<>(photos));
    }

    private Rental rent(Long userId, Machine machine, int inDays, int days) {
        return machineService.rent(userId, machine.id(), request(inDays, days, false, String.valueOf(500 * days)));
    }

    private static RentRequest request(int inDays, int days, boolean operator, String price) {
        OffsetDateTime start = LocalDate.now(BANGLADESH).plusDays(inDays).atTime(10, 0).atZone(BANGLADESH).toOffsetDateTime();
        return new RentRequest(start, days, operator, new BigDecimal(price), null);
    }

    private List<Long> search(Long userId) {
        return machineService.search(userId, "", null, 0).items().stream().map(Machine::id).toList();
    }

    private Type latest(Long userId) {
        return notificationService.getLatest(userId).items().getFirst().type();
    }

    private static void assertStatus(HttpStatus expected, Executable action) {
        assertEquals(expected, assertThrows(ApiException.class, action).getStatus());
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
