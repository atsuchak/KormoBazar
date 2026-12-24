package com.kormobazar.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

import com.kormobazar.dto.ChatResponses.Message;
import com.kormobazar.dto.ChatResponses.MessageEvent;
import com.kormobazar.model.User;
import com.kormobazar.repository.UserRepository;
import com.kormobazar.service.TokenService;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/** Connects over a real port. Users are mocked, so nothing is written to the database. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ChatSocketTest {

    @Value("${local.server.port}")
    private int port;
    @Autowired
    private ChatSocketHandler handler;
    @Autowired
    private TokenService tokenService;
    @MockitoBean
    private UserRepository userRepository;

    private final BlockingQueue<String> received = new LinkedBlockingQueue<>();

    @Test
    void signedInUserGetsOnlyOwnEvents() throws Exception {
        when(userRepository.findById(1L)).thenReturn(Optional.of(new User()));
        try (WebSocketSession session = connect()) {
            session.sendMessage(new TextMessage(tokenService.createAccessToken(1L)));
            assertEquals("{\"type\":\"ready\"}", next());
            session.sendMessage(new TextMessage("ping"));
            assertEquals("{\"type\":\"pong\"}", next());

            handler.push(2L, event("for someone else"));
            handler.push(1L, event("হ্যালো"));
            assertTrue(next().contains("\"body\":\"হ্যালো\""));
            assertNull(received.poll(200, TimeUnit.MILLISECONDS));
        }
    }

    @Test
    void badTokenAndUnknownUserAreDisconnected() throws Exception {
        for (String token : new String[] {"not-a-token", tokenService.createAccessToken(3L)}) {
            try (WebSocketSession session = connect()) {
                session.sendMessage(new TextMessage(token));
                assertEquals("closed 4401", next());
            }
        }
    }

    private WebSocketSession connect() throws Exception {
        return new StandardWebSocketClient().execute(new TextWebSocketHandler() {
            @Override
            protected void handleTextMessage(WebSocketSession session, TextMessage message) {
                received.add(message.getPayload());
            }

            @Override
            public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
                received.add("closed " + status.getCode());
            }
        }, "ws://localhost:" + port + "/api/ws").get(5, TimeUnit.SECONDS);
    }

    private String next() throws InterruptedException {
        return received.poll(5, TimeUnit.SECONDS);
    }

    private static MessageEvent event(String body) {
        return new MessageEvent("message", 5L, new Message(1L, false, body, OffsetDateTime.now()));
    }
}
