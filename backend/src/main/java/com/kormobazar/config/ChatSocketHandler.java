package com.kormobazar.config;

import com.kormobazar.model.User;
import com.kormobazar.repository.UserRepository;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.adapter.NativeWebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.json.JsonMapper;

/**
 * Pushes events to signed-in users. Browsers cannot send an Authorization header here, so the first text is the
 * access token, answered with "ready". Every later text is a heartbeat, answered with "pong".
 */
@Component
public class ChatSocketHandler extends TextWebSocketHandler {

    /** Tells the client to get a new access token before it connects again. */
    static final CloseStatus TOKEN_REJECTED = new CloseStatus(4401, "Token rejected");
    /** Longer than two client heartbeats. Also drops connections that never sign in. */
    private static final long IDLE_TIMEOUT_MS = 60_000;
    private static final int SEND_TIMEOUT_MS = 5_000;
    private static final int SEND_BUFFER_BYTES = 64 * 1024;
    private static final Logger log = LoggerFactory.getLogger(ChatSocketHandler.class);

    // shortcut: connections live in this process only, add a shared broker when running several instances.
    private final Map<String, Connection> connections = new ConcurrentHashMap<>();
    private final JwtDecoder jwtDecoder;
    private final UserRepository userRepository;
    private final JsonMapper jsonMapper;

    public ChatSocketHandler(JwtDecoder jwtDecoder, UserRepository userRepository, JsonMapper jsonMapper) {
        this.jwtDecoder = jwtDecoder;
        this.userRepository = userRepository;
        this.jsonMapper = jsonMapper;
    }

    public void push(Long userId, Object event) {
        String json = jsonMapper.writeValueAsString(event);
        for (Connection connection : connections.values()) {
            if (connection.userId().equals(userId)) {
                send(connection.session(), json);
            }
        }
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        if (session instanceof NativeWebSocketSession wrapper
                && wrapper.getNativeSession() instanceof jakarta.websocket.Session nativeSession) {
            nativeSession.setMaxIdleTimeout(IDLE_TIMEOUT_MS);
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
        Connection connection = connections.get(session.getId());
        if (connection == null) {
            signIn(session, message.getPayload());
        } else if (connection.expiresAt().isBefore(Instant.now())) {
            session.close(TOKEN_REJECTED);
        } else {
            send(connection.session(), "{\"type\":\"pong\"}");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        connections.remove(session.getId());
    }

    private void signIn(WebSocketSession session, String token) throws IOException {
        try {
            Jwt jwt = jwtDecoder.decode(token);
            Long userId = Long.valueOf(jwt.getSubject());
            if (userRepository.findById(userId).map(User::isActive).orElse(false)) {
                Connection connection = new Connection(
                        new ConcurrentWebSocketSessionDecorator(session, SEND_TIMEOUT_MS, SEND_BUFFER_BYTES),
                        userId, jwt.getExpiresAt());
                connections.put(session.getId(), connection);
                send(connection.session(), "{\"type\":\"ready\"}");
                return;
            }
        } catch (JwtException ex) {
            // Closed below, the same as an inactive account.
        }
        session.close(TOKEN_REJECTED);
    }

    /** A lost connection must not fail the sender's request. The receiver reloads after reconnecting. */
    private void send(WebSocketSession session, String json) {
        try {
            session.sendMessage(new TextMessage(json));
        } catch (IOException | RuntimeException ex) {
            log.debug("Dropping WebSocket {}", session.getId(), ex);
            connections.remove(session.getId());
            try {
                session.close(CloseStatus.SESSION_NOT_RELIABLE);
            } catch (IOException | RuntimeException ignored) {
                // Already gone.
            }
        }
    }

    private record Connection(WebSocketSession session, Long userId, Instant expiresAt) {}
}
