package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.AdminDtos.Reason;
import com.kormobazar.dto.ContactDtos.AskForCall;
import com.kormobazar.dto.ContactDtos.ContactRow;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.service.ContactService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Takes the number of a visitor without an account. SecurityConfig lets only admins read the list. */
@RestController
public class ContactController {

    private static final MessageResponse SAVED = new MessageResponse("Saved");

    private final ContactService contactService;

    public ContactController(ContactService contactService) {
        this.contactService = contactService;
    }

    @PostMapping("/api/contact-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse ask(@Valid @RequestBody AskForCall request) {
        contactService.ask(request);
        return SAVED;
    }

    @GetMapping("/api/admin/contact-requests")
    public Page<ContactRow> getRequests(
            @RequestParam(defaultValue = "true") boolean open,
            @RequestParam(defaultValue = "0") @Min(0) @Max(100_000) int page) {
        return contactService.getRequests(open, page);
    }

    @PostMapping("/api/admin/contact-requests/{id}/called")
    public MessageResponse markCalled(
            @CurrentUserId Long adminId, @PathVariable Long id, @Valid @RequestBody Reason body) {
        contactService.markCalled(adminId, id, body.reason());
        return SAVED;
    }
}
