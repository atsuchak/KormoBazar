package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.CancelRequest;
import com.kormobazar.dto.MachineDtos.CameraPhotos;
import com.kormobazar.dto.MachineDtos.Machine;
import com.kormobazar.dto.MachineDtos.MachinePage;
import com.kormobazar.dto.MachineDtos.MyMachines;
import com.kormobazar.dto.MachineDtos.RateRental;
import com.kormobazar.dto.MachineDtos.RentRequest;
import com.kormobazar.dto.MachineDtos.Rental;
import com.kormobazar.dto.MachineDtos.SaveMachine;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.dto.WorkerProfileResponse.BusyTime;
import com.kormobazar.service.MachineService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Machine listings and rentals. The list and the photos are public, see SecurityConfig. */
@RestController
@RequestMapping("/api")
@Validated
public class MachineController {

    private final MachineService machineService;

    public MachineController(MachineService machineService) {
        this.machineService = machineService;
    }

    /** Someone who is signed in gets the machines near their saved place. */
    @GetMapping("/machines")
    public MachinePage search(
            @AuthenticationPrincipal Jwt viewer,
            @RequestParam(required = false) @Size(max = 80) String q,
            @RequestParam(required = false) Long category,
            @RequestParam(defaultValue = "0") @Min(0) @Max(500) int page
    ) {
        return machineService.search(viewer == null ? null : Long.valueOf(viewer.getSubject()), q, category, page);
    }

    @GetMapping("/machines/photos/{photoId}")
    public ResponseEntity<byte[]> photo(@PathVariable UUID photoId) {
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                // A changed photo gets a new id.
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .body(machineService.getPhoto(photoId));
    }

    @GetMapping("/machines/mine")
    public MyMachines mine(@CurrentUserId Long userId) {
        return machineService.getOwn(userId);
    }

    @GetMapping("/machines/{id}")
    public Machine get(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.get(userId, id);
    }

    @GetMapping("/machines/{id}/busy")
    public List<BusyTime> busy(@PathVariable Long id) {
        return machineService.getBusyTimes(id);
    }

    @PostMapping("/machines")
    @ResponseStatus(HttpStatus.CREATED)
    public Machine create(@CurrentUserId Long userId, @Valid @RequestBody SaveMachine request) {
        return machineService.create(userId, request);
    }

    @PutMapping("/machines/{id}")
    public Machine update(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody SaveMachine request) {
        return machineService.update(userId, id, request);
    }

    @DeleteMapping("/machines/{id}")
    public MessageResponse remove(@CurrentUserId Long userId, @PathVariable Long id) {
        machineService.remove(userId, id);
        return new MessageResponse("Machine removed");
    }

    @PostMapping("/machines/{id}/rentals")
    @ResponseStatus(HttpStatus.CREATED)
    public Rental rent(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody RentRequest request) {
        return machineService.rent(userId, id, request);
    }

    @GetMapping("/rentals")
    public List<Rental> rentals(@CurrentUserId Long userId) {
        return machineService.getRentals(userId);
    }

    @GetMapping("/rentals/{id}")
    public Rental rental(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.getRental(userId, id);
    }

    @PostMapping("/rentals/{id}/accept")
    public Rental accept(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.accept(userId, id);
    }

    @PostMapping("/rentals/{id}/decline")
    public Rental decline(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.decline(userId, id);
    }

    @PostMapping("/rentals/{id}/cancel")
    public Rental cancel(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody CancelRequest why) {
        return machineService.cancel(userId, id, why);
    }

    @PostMapping("/rentals/{id}/handover")
    public Rental handOver(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody CameraPhotos request) {
        return machineService.handOver(userId, id, request.photos());
    }

    @PostMapping("/rentals/{id}/handover/confirm")
    public Rental confirmHandover(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.answerHandover(userId, id, true);
    }

    @PostMapping("/rentals/{id}/handover/reject")
    public Rental rejectHandover(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.answerHandover(userId, id, false);
    }

    @PostMapping("/rentals/{id}/return")
    public Rental giveBack(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody CameraPhotos request) {
        return machineService.giveBack(userId, id, request.photos());
    }

    @PostMapping("/rentals/{id}/return/confirm")
    public Rental confirmReturn(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.answerReturn(userId, id, true);
    }

    @PostMapping("/rentals/{id}/return/reject")
    public Rental rejectReturn(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.answerReturn(userId, id, false);
    }

    /** From the owner, after the end of the rental. */
    @PostMapping("/rentals/{id}/not-back")
    public Rental reportNotBack(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.reportNotBack(userId, id);
    }

    @PostMapping("/rentals/{id}/no-show")
    public Rental noShow(@CurrentUserId Long userId, @PathVariable Long id) {
        return machineService.reportNoShow(userId, id);
    }

    @PostMapping("/rentals/{id}/rating")
    public Rental rate(@CurrentUserId Long userId, @PathVariable Long id, @Valid @RequestBody RateRental request) {
        return machineService.rate(userId, id, request.rating());
    }

    /** Evidence of a rental, only for its two sides. */
    @GetMapping("/rentals/{id}/photos/{photoId}")
    public ResponseEntity<byte[]> rentalPhoto(
            @CurrentUserId Long userId, @PathVariable Long id, @PathVariable UUID photoId) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).body(machineService.getRentalPhoto(userId, id, photoId));
    }
}
