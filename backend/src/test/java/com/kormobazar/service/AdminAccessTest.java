package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.kormobazar.model.UserRole;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/** Calls every admin endpoint that exists, so a new one cannot be forgotten. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminAccessTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;
    @Autowired
    private TokenService tokenService;
    @Autowired
    private JdbcTemplate jdbc;

    private record Endpoint(RequestMethod method, String path) {}

    @Test
    void everyAdminEndpointIsOnlyForAdmins() throws Exception {
        List<Endpoint> endpoints = mappings.getHandlerMethods().keySet().stream()
                .flatMap(info -> info.getPatternValues().stream().filter(path -> path.startsWith("/api/admin"))
                        .flatMap(path -> info.getMethodsCondition().getMethods().stream().map(method -> new Endpoint(method, path))))
                .sorted((a, b) -> (a.path() + a.method()).compareTo(b.path() + b.method())).toList();
        assertTrue(endpoints.size() > 50, "Only " + endpoints.size() + " endpoints were found");

        Map<String, Long> refused = Map.of(
                "customer", user(UserRole.CUSTOMER, false, true), "worker", user(UserRole.WORKER, false, true),
                "suspended customer", user(UserRole.CUSTOMER, true, true), "suspended worker", user(UserRole.WORKER, true, true),
                "suspended admin", user(UserRole.ADMIN, true, true), "deleted admin", user(UserRole.ADMIN, false, false));
        Long admin = user(UserRole.ADMIN, false, true);
        List<String> wrong = new ArrayList<>();
        for (Endpoint endpoint : endpoints) {
            if (call(endpoint, null) != 401) {
                wrong.add(endpoint + " without a token");
            }
            for (var caller : refused.entrySet()) {
                if (call(endpoint, caller.getValue()) != 403) {
                    wrong.add(endpoint + " as " + caller.getKey());
                }
            }
            int asAdmin = call(endpoint, admin);
            assertFalse(asAdmin == 401 || asAdmin == 403 || asAdmin >= 500, endpoint + " answered an admin with " + asAdmin);
            System.out.println("ACCESS " + endpoint.method() + " " + endpoint.path() + " admin=" + asAdmin);
        }
        assertEquals(List.of(), wrong);
    }

    /** Ids that do not exist and an empty body, so nothing is changed. */
    private int call(Endpoint endpoint, Long userId) throws Exception {
        String path = endpoint.path().replaceAll("\\{\\w+:(\\w+)[^}]*}", "$1")
                .replace("{kind}", "GIG").replace("{photoId}", "00000000-0000-0000-0000-000000000000")
                .replaceAll("\\{\\w+}", "0");
        var request = MockMvcRequestBuilders.request(HttpMethod.valueOf(endpoint.method().name()), path)
                .contentType(MediaType.APPLICATION_JSON).content("{}");
        if (userId != null) {
            request.header("Authorization", "Bearer " + tokenService.createAccessToken(userId));
        }
        return mvc.perform(request).andReturn().getResponse().getStatus();
    }

    private Long user(UserRole role, boolean suspended, boolean active) {
        String name = "access-" + System.nanoTime();
        return jdbc.queryForObject("""
                INSERT INTO users (full_name, username, email, password_hash, role, is_active, suspended_at)
                VALUES ('Access Test', ?, ?, 'x', ?, ?, CASE WHEN ? THEN NOW() END) RETURNING id
                """, Long.class, name, name + "@test.invalid", role.name(), active, suspended);
    }
}
