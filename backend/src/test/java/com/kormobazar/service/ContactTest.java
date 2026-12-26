package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.kormobazar.dto.ContactDtos.AskForCall;
import com.kormobazar.dto.ContactDtos.ContactRow;
import com.kormobazar.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** Visitors who want a call. Everything is rolled back. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ContactTest {

    private static final String PHONE = "01700000000";

    @Autowired
    private MockMvc mvc;
    @Autowired
    private ContactService contactService;
    @Autowired
    private AdminPaymentService adminPaymentService;
    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void visitorAsksWithoutAnAccountAndNeedsARealNumber() throws Exception {
        jdbc.update("DELETE FROM contact_requests");
        assertEquals(201, ask("{\"phone\": \"01700000000\"}"));
        assertEquals(400, ask("{\"phone\": \"12345\", \"question\": \"Hello\"}"));
        assertEquals(400, ask("{\"question\": \"Hello\"}"));
        assertEquals(1, contactService.getRequests(true, 0).total());
    }

    @Test
    void oneNumberAndEverybodyTogetherHaveALimit() {
        jdbc.update("DELETE FROM contact_requests");
        for (int i = 0; i < ContactService.MAX_PER_NUMBER; i++) {
            contactService.ask(new AskForCall(PHONE, null));
        }
        assertStatus(HttpStatus.TOO_MANY_REQUESTS, PHONE);
        contactService.ask(new AskForCall("01800000000", null));
        jdbc.update("INSERT INTO contact_requests (phone) SELECT '01900000000' FROM generate_series(1, ?)", ContactService.MAX_PER_DAY);
        assertStatus(HttpStatus.TOO_MANY_REQUESTS, "01600000000");
    }

    @Test
    void adminCallsOnceAndItIsInTheAuditLog() {
        jdbc.update("DELETE FROM contact_requests");
        contactService.ask(new AskForCall(PHONE, "  How do I rent a pump? "));
        ContactRow asked = contactService.getRequests(true, 0).items().getFirst();
        assertEquals("How do I rent a pump?", asked.question());
        assertEquals(1, adminPaymentService.getCounts().contactRequests());

        Long admin = jdbc.queryForObject("""
                INSERT INTO users (full_name, username, email, password_hash, role)
                VALUES ('Call Admin', 'call-admin-test', 'call-admin@test.invalid', 'x', 'ADMIN') RETURNING id
                """, Long.class);
        contactService.markCalled(admin, asked.id(), "Explained the deposit");
        assertEquals(HttpStatus.CONFLICT,
                assertThrows(ApiException.class, () -> contactService.markCalled(admin, asked.id(), "Again")).getStatus());
        assertEquals(0, adminPaymentService.getCounts().contactRequests());
        ContactRow called = contactService.getRequests(false, 0).items().getFirst();
        assertEquals("Call Admin", called.calledBy());
        assertEquals("Explained the deposit", called.note());
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM admin_audit_log WHERE action = 'CALL_VISITOR' AND target_id = ?", Integer.class, asked.id()));
    }

    private int ask(String body) throws Exception {
        return mvc.perform(post("/api/contact-requests").contentType(MediaType.APPLICATION_JSON).content(body))
                .andReturn().getResponse().getStatus();
    }

    private void assertStatus(HttpStatus expected, String phone) {
        assertEquals(expected,
                assertThrows(ApiException.class, () -> contactService.ask(new AskForCall(phone, null))).getStatus());
    }
}
