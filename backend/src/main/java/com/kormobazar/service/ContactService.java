package com.kormobazar.service;

import com.kormobazar.dto.AdminDtos;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.ContactDtos.AskForCall;
import com.kormobazar.dto.ContactDtos.ContactRow;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.ContactRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Visitors of the landing page leave a number, and an admin calls them. */
@Service
public class ContactService {

    static final int MAX_PER_NUMBER = 3;
    /**
     * shortcut: nobody is signed in here and the number can be made up, so one limit for everybody protects the table.
     * Add a limit per address or a captcha when somebody uses it up on purpose.
     */
    static final int MAX_PER_DAY = 300;

    private final ContactRepository contactRepository;
    private final AuditRepository auditRepository;

    public ContactService(ContactRepository contactRepository, AuditRepository auditRepository) {
        this.contactRepository = contactRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional
    public void ask(AskForCall request) {
        if (contactRepository.countInLastDay(request.phone()) >= MAX_PER_NUMBER
                || contactRepository.countInLastDay(null) >= MAX_PER_DAY) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again tomorrow.");
        }
        String question = request.question() == null || request.question().isBlank() ? null : request.question().trim();
        contactRepository.create(request.phone(), question);
    }

    public Page<ContactRow> getRequests(boolean open, int page) {
        return contactRepository.find(open, AdminDtos.PAGE_SIZE, page * AdminDtos.PAGE_SIZE);
    }

    @Transactional
    public void markCalled(Long adminId, Long id, String note) {
        if (!contactRepository.markCalled(id, adminId, note.trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "Somebody has already called this number");
        }
        auditRepository.save(adminId, AuditAction.CALL_VISITOR, AuditRepository.CONTACT_REQUEST, id, note.trim(), null, null);
    }
}
