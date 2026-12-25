package com.kormobazar.service;

import com.kormobazar.config.MatchingProperties;
import com.kormobazar.config.RentalProperties;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.MachineDtos.Machine;
import com.kormobazar.dto.MachineDtos.MachinePage;
import com.kormobazar.dto.MachineDtos.MyMachines;
import com.kormobazar.dto.MachineDtos.RentRequest;
import com.kormobazar.dto.MachineDtos.RentUnit;
import com.kormobazar.dto.MachineDtos.Rental;
import com.kormobazar.dto.MachineDtos.SaveMachine;
import com.kormobazar.dto.NotificationResponses.Type;
import com.kormobazar.dto.WorkerProfileResponse.BusyTime;
import com.kormobazar.exception.ApiException;
import com.kormobazar.model.User;
import com.kormobazar.model.UserRole;
import com.kormobazar.repository.MachineRepository;
import com.kormobazar.repository.RentalRepository;
import com.kormobazar.repository.RentalRepository.Changed;
import com.kormobazar.repository.RentalRepository.Step;
import com.kormobazar.repository.UserRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Machine rental. Customers and workers can rent out their machines, only customers can rent one. */
@Service
public class MachineService {

    static final int PAGE_SIZE = 20;
    static final int MAX_MACHINES = 30;
    private static final int RENTAL_LIMIT = 100;
    private static final int MAX_HOURS = 24;
    private static final int MAX_DAYS_AHEAD = 60;
    private static final ZoneId BANGLADESH = ZoneId.of("Asia/Dhaka");
    private static final String JPEG = "data:image/jpeg;base64,";

    private final UserRepository userRepository;
    private final MachineRepository machineRepository;
    private final RentalRepository rentalRepository;
    private final NotificationService notifications;
    private final RentalProperties rental;
    private final MatchingProperties matching;

    public MachineService(
            UserRepository userRepository,
            MachineRepository machineRepository,
            RentalRepository rentalRepository,
            NotificationService notifications,
            RentalProperties rental,
            MatchingProperties matching
    ) {
        this.userRepository = userRepository;
        this.machineRepository = machineRepository;
        this.rentalRepository = rentalRepository;
        this.notifications = notifications;
        this.rental = rental;
        this.matching = matching;
    }

    /** @param viewerId null for guests */
    @Transactional(readOnly = true)
    public MachinePage search(Long viewerId, String query, Long categoryId, int page) {
        // One extra row tells whether there are more.
        List<Machine> rows = machineRepository.search(
                viewerId, query == null ? "" : query.trim(), categoryId, PAGE_SIZE + 1, page * PAGE_SIZE);
        return new MachinePage(
                rows.stream().limit(PAGE_SIZE).toList(), rows.size() > PAGE_SIZE, machineRepository.findCategories());
    }

    public Machine get(Long viewerId, Long machineId) {
        return machineRepository.find(viewerId, machineId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Machine not found"));
    }

    public byte[] getPhoto(UUID photoId) {
        return machineRepository.findPhoto(photoId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Photo not found"));
    }

    public List<BusyTime> getBusyTimes(Long machineId) {
        return rentalRepository.findBusyTimes(machineId);
    }

    @Transactional(readOnly = true)
    public MyMachines getOwn(Long ownerId) {
        requireOwner(ownerId);
        int radius = machineRepository.radiusKm(ownerId);
        return new MyMachines(machineRepository.findOwn(ownerId), machineRepository.findCategories(),
                radius, radius < rental.minRadiusKm());
    }

    @Transactional
    public Machine create(Long ownerId, SaveMachine request) {
        User owner = requireOwner(ownerId);
        requireNotSuspended(ownerId);
        requireNotBlocked(ownerId);
        if (owner.getPhone() == null) {
            throw new ApiException(HttpStatus.PRECONDITION_FAILED, "Add your phone number first");
        }
        if (machineRepository.findOwn(ownerId).size() >= MAX_MACHINES) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "You have too many machines");
        }
        Long id = machineRepository.create(ownerId, request).orElseThrow(MachineService::unknownCategory);
        savePhotos(id, request.photos());
        return get(ownerId, id);
    }

    /** Requests that were already sent keep the price they were made for. */
    @Transactional
    public Machine update(Long ownerId, Long machineId, SaveMachine request) {
        requireNotSuspended(ownerId);
        lockOwn(ownerId, machineId);
        if (!machineRepository.update(machineId, request)) {
            throw unknownCategory();
        }
        savePhotos(machineId, request.photos());
        return get(ownerId, machineId);
    }

    @Transactional
    public void remove(Long ownerId, Long machineId) {
        lockOwn(ownerId, machineId);
        if (rentalRepository.hasActive(machineId)) {
            throw new ApiException(HttpStatus.CONFLICT, "This machine is still booked");
        }
        rentalRepository.declineAll(machineId, ownerId).forEach(this::notifyDeclined);
        machineRepository.remove(machineId);
    }

    /** Before the account of an owner goes away. */
    @Transactional
    public void declineAll(Long ownerId) {
        for (Machine machine : machineRepository.findOwn(ownerId)) {
            rentalRepository.declineAll(machine.id(), ownerId).forEach(this::notifyDeclined);
        }
    }

    @Transactional
    public Rental rent(Long customerId, Long machineId, RentRequest request) {
        WorkRequestService.requireNotSuspended(userRepository, customerId, UserRole.CUSTOMER);
        if (rentalRepository.countCreatedInLastHour(customerId) >= WorkRequestService.MAX_PER_HOUR) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again later.");
        }
        machineRepository.lock(machineId);
        Machine machine = get(customerId, machineId);
        if (machine.mine()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot rent your own machine");
        }
        if (request.withOperator() && machine.operatorFee() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This machine comes without an operator");
        }
        BigDecimal perUnit = request.withOperator() ? machine.rate().add(machine.operatorFee()) : machine.rate();
        if (request.price().compareTo(perUnit.multiply(BigDecimal.valueOf(request.units()))) > 0) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "The price is higher than the listed price");
        }

        OffsetDateTime now = OffsetDateTime.now();
        LocalDate day = request.startAt().atZoneSameInstant(BANGLADESH).toLocalDate();
        boolean daily = machine.rentUnit() == RentUnit.DAILY;
        OffsetDateTime startAt = daily ? startOf(day) : request.startAt();
        OffsetDateTime endAt = daily ? startOf(day.plusDays(request.units())) : startAt.plusHours(request.units());
        // A machine can still be rented for today, so its owner has until the end of that day.
        OffsetDateTime latestAnswer = daily ? startOf(day.plusDays(1)) : startAt;
        LocalDate today = LocalDate.now(BANGLADESH);
        if (!latestAnswer.isAfter(now) || day.isAfter(today.plusDays(MAX_DAYS_AHEAD))
                || (!daily && request.units() > MAX_HOURS)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The machine cannot be rented for this time");
        }
        if (!rentalRepository.isFree(machineId, startAt, endAt)) {
            throw alreadyRented();
        }
        OffsetDateTime replyBy = now.plusHours(matching.bookingReplyHours());
        Long id;
        try {
            id = rentalRepository.create(customerId, machine, request, startAt, endAt,
                    replyBy.isBefore(latestAnswer) ? replyBy : latestAnswer);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.GONE, "The owner has not answered your last request yet");
        }
        Long ownerId = machineRepository.findOwnerId(machineId);
        notifications.notify(ownerId, Type.RENT_REQUESTED, machine.name(), id);
        return getRental(customerId, id);
    }

    public List<Rental> getRentals(Long userId) {
        requireOwner(userId);
        return rentalRepository.findForUser(userId, RENTAL_LIMIT);
    }

    public Rental getRental(Long userId, Long rentalId) {
        requireOwner(userId);
        return rentalRepository.find(userId, rentalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Rental not found"));
    }

    /**
     * Reserves the machine. Other requests for the same time are declined.
     * shortcut: confirms without the 500 taka deposit of SRS 16.4, add the payment before real use.
     */
    @Transactional
    public Rental accept(Long ownerId, Long rentalId) {
        requireNotSuspended(ownerId);
        Long machineId = getRental(ownerId, rentalId).machineId();
        machineRepository.lock(machineId);
        requireNotBlocked(ownerId);
        if (get(ownerId, machineId).hiddenReason() != null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This machine is hidden");
        }
        try {
            Changed changed = rentalRepository.answer(rentalId, ownerId, true).orElseThrow(MachineService::gone);
            notifications.notify(changed.customerId(), Type.RENT_ACCEPTED, changed.machineName(), rentalId);
        } catch (DataIntegrityViolationException ex) {
            throw alreadyRented();
        }
        rentalRepository.declineOverlapping(rentalId, ownerId).forEach(this::notifyDeclined);
        return getRental(ownerId, rentalId);
    }

    @Transactional
    public Rental decline(Long ownerId, Long rentalId) {
        requireOwner(ownerId);
        notifyDeclined(rentalRepository.answer(rentalId, ownerId, false).orElseThrow(MachineService::gone));
        return getRental(ownerId, rentalId);
    }

    /** A confirmed rental that the owner cancels makes the radius of all their machines 1 km smaller. */
    @Transactional
    public Rental cancel(Long userId, Long rentalId, CancelRequest why) {
        boolean owner = getRental(userId, rentalId).mine();
        if (!why.reason().isFor(owner ? UserRole.MACHINE_OWNER : UserRole.CUSTOMER)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown reason");
        }
        Changed changed = rentalRepository.cancel(rentalId, userId, why).orElseThrow(MachineService::gone);
        notifications.notify(
                owner ? changed.customerId() : changed.ownerId(), Type.RENT_CANCELLED, changed.machineName(), rentalId);
        return getRental(userId, rentalId);
    }

    /** The renter has to agree before the rental starts. */
    @Transactional
    public Rental handOver(Long ownerId, Long rentalId, List<String> photos) {
        machineRepository.lock(getRental(ownerId, rentalId).machineId());
        return submit(ownerId, rentalId, Step.HAND_OVER, "HANDOVER", photos, Type.RENT_HANDOVER);
    }

    /** The late fee counts up to this moment, unless the owner says that the machine is not back. */
    @Transactional
    public Rental giveBack(Long renterId, Long rentalId, List<String> photos) {
        return submit(renterId, rentalId, Step.GIVE_BACK, "RETURN", photos, Type.RENT_RETURN);
    }

    @Transactional
    public Rental answerHandover(Long userId, Long rentalId, boolean received) {
        advance(userId, rentalId, received ? Step.CONFIRM_HANDOVER : Step.REJECT_HANDOVER,
                received ? Type.RENT_STARTED : Type.RENT_HANDOVER_REJECTED);
        return getRental(userId, rentalId);
    }

    @Transactional
    public Rental answerReturn(Long ownerId, Long rentalId, boolean received) {
        advance(ownerId, rentalId, received ? Step.CONFIRM_RETURN : Step.REJECT_RETURN,
                received ? Type.RENT_COMPLETED : Type.RENT_RETURN_REJECTED);
        return getRental(ownerId, rentalId);
    }

    /** Counts like a cancellation by the side that did not come. Nobody checks the report, but the
     *  other side can appeal, see AppealService. */
    @Transactional
    public Rental reportNoShow(Long userId, Long rentalId) {
        boolean owner = getRental(userId, rentalId).mine();
        Changed changed = rentalRepository.reportNoShow(rentalId, userId, owner).orElseThrow(MachineService::gone);
        notifyOther(userId, changed, Type.RENT_NO_SHOW);
        return getRental(userId, rentalId);
    }

    @Transactional
    public Rental rate(Long userId, Long rentalId, int rating) {
        getRental(userId, rentalId);
        if (!rentalRepository.rate(rentalId, userId, rating)) {
            throw gone();
        }
        return getRental(userId, rentalId);
    }

    public byte[] getRentalPhoto(Long userId, Long rentalId, UUID photoId) {
        requireOwner(userId);
        return rentalRepository.findPhoto(userId, rentalId, photoId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Photo not found"));
    }

    private Rental submit(Long userId, Long rentalId, Step step, String stage, List<String> photos, Type news) {
        // Ids of saved photos are not enough here, every photo has to be new.
        List<byte[]> taken = photos.stream().map(MachineService::jpeg).toList();
        advance(userId, rentalId, step, news);
        rentalRepository.savePhotos(rentalId, stage, taken);
        return getRental(userId, rentalId);
    }

    private void advance(Long userId, Long rentalId, Step step, Type news) {
        requireOwner(userId);
        notifyOther(userId, rentalRepository.advance(rentalId, userId, step).orElseThrow(MachineService::gone), news);
    }

    private void notifyOther(Long userId, Changed changed, Type news) {
        Long other = userId.equals(changed.ownerId()) ? changed.customerId() : changed.ownerId();
        notifications.notify(other, news, changed.machineName(), changed.id());
    }

    private void notifyBoth(Changed changed, Type news) {
        notifications.notify(changed.customerId(), news, changed.machineName(), changed.id());
        notifications.notify(changed.ownerId(), news, changed.machineName(), changed.id());
    }

    /** What happens without anyone pressing a button. */
    @Scheduled(fixedDelay = 60_000)
    @Transactional
    public void followClock() {
        rentalRepository.completeUnanswered(matching.completionReplyHours())
                .forEach(changed -> notifyBoth(changed, Type.RENT_COMPLETED));
        rentalRepository.findNewlyOverdue().forEach(changed -> notifyBoth(changed, Type.RENT_OVERDUE));
        rentalRepository.closeForgotten().forEach(changed -> notifyBoth(changed, Type.RENT_CANCELLED));
        for (Changed changed : rentalRepository.expireUnanswered()) {
            notifications.notify(changed.customerId(), Type.RENT_EXPIRED, changed.machineName(), changed.id());
        }
    }

    private void notifyDeclined(Changed changed) {
        notifications.notify(changed.customerId(), Type.RENT_DECLINED, changed.machineName(), changed.id());
    }

    private void savePhotos(Long machineId, List<String> photos) {
        List<UUID> order = new ArrayList<>();
        for (String photo : photos) {
            order.add(photo.startsWith(JPEG) ? machineRepository.addPhoto(machineId, jpeg(photo)) : photoId(photo));
        }
        if (!machineRepository.arrangePhotos(machineId, order)) {
            throw badPhoto();
        }
    }

    private static byte[] jpeg(String dataUrl) {
        if (!dataUrl.startsWith(JPEG)) {
            throw badPhoto();
        }
        byte[] data;
        try {
            data = Base64.getDecoder().decode(dataUrl.substring(JPEG.length()));
        } catch (IllegalArgumentException ex) {
            throw badPhoto();
        }
        // Every JPEG starts with these bytes, whatever the sender calls it.
        if (data.length < 3 || data[0] != (byte) 0xFF || data[1] != (byte) 0xD8 || data[2] != (byte) 0xFF) {
            throw badPhoto();
        }
        return data;
    }

    private static UUID photoId(String text) {
        try {
            return UUID.fromString(text);
        } catch (IllegalArgumentException ex) {
            throw badPhoto();
        }
    }

    private static OffsetDateTime startOf(LocalDate day) {
        return day.atStartOfDay(BANGLADESH).toOffsetDateTime();
    }

    private void lockOwn(Long ownerId, Long machineId) {
        requireOwner(ownerId);
        machineRepository.lock(machineId);
        if (!get(ownerId, machineId).mine()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Machine not found");
        }
    }

    private User requireOwner(Long userId) {
        return userRepository.findById(userId)
                .filter(user -> user.isActive()
                        && (user.getRole() == UserRole.CUSTOMER || user.getRole() == UserRole.WORKER))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "This account cannot do that"));
    }

    private void requireNotSuspended(Long userId) {
        requireOwner(userId);
        if (userRepository.lockAndCheckSuspended(userId)) {
            throw WorkRequestService.suspended();
        }
    }

    private void requireNotBlocked(Long ownerId) {
        if (machineRepository.radiusKm(ownerId) < rental.minRadiusKm()) {
            throw new ApiException(HttpStatus.LOCKED, "You cancelled too many rentals");
        }
    }

    private static ApiException unknownCategory() {
        return new ApiException(HttpStatus.BAD_REQUEST, "Unknown category");
    }

    private static ApiException badPhoto() {
        return new ApiException(HttpStatus.BAD_REQUEST, "Only JPEG photos are allowed");
    }

    private static ApiException alreadyRented() {
        return new ApiException(HttpStatus.CONFLICT, "This machine is already booked at this time");
    }

    private static ApiException gone() {
        return new ApiException(HttpStatus.GONE, "This rental can no longer be changed");
    }
}
