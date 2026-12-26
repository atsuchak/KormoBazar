package com.kormobazar.config;

import com.kormobazar.model.UserRole;
import com.kormobazar.repository.UserRepository;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.DispatcherType;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;

/** Requires a valid JWT on every endpoint that is not explicitly public. */
@Configuration
public class SecurityConfig {

    private final SecretKey jwtKey;

    public SecurityConfig(@Value("${app.auth.jwt-secret}") String jwtSecret) {
        byte[] secret = jwtSecret.getBytes(StandardCharsets.UTF_8);
        if (secret.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 characters");
        }
        this.jwtKey = new SecretKeySpec(secret, "HmacSHA256");
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, ObjectProvider<UserRepository> users) throws Exception {
        return http
                // Safe without CSRF tokens: APIs use a Bearer header and the refresh cookie is SameSite=Strict.
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Without this, server errors on public endpoints would surface as 401.
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        // Asks the database each time, the token says nothing about the role.
                        .requestMatchers("/api/admin/**").access((token, request) ->
                                new AuthorizationDecision(isAdmin(token.get(), users.getObject())))
                        .requestMatchers("/api/auth/**", "/api/health").permitAll()
                        // The chat socket checks the access token itself, see ChatSocketHandler.
                        .requestMatchers("/api/ws").permitAll()
                        // SSLCommerz cannot sign in. Every payment is checked with the gateway, see PaymentService.
                        .requestMatchers(HttpMethod.POST, "/api/payments/sslcommerz/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/profile/verify-email", "/api/contact-requests").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/marketplace", "/api/machines", "/api/machines/photos/*").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth2 -> oauth2.jwt(Customizer.withDefaults()))
                .build();
    }

    private static boolean isAdmin(Authentication token, UserRepository users) {
        return token instanceof JwtAuthenticationToken jwt && users.findById(Long.valueOf(jwt.getName()))
                .filter(user -> user.isActive() && user.getSuspendedAt() == null && user.getRole() == UserRole.ADMIN)
                .isPresent();
    }

    @Bean
    JwtEncoder jwtEncoder() {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtKey));
    }

    @Bean
    JwtDecoder jwtDecoder() {
        return NimbusJwtDecoder.withSecretKey(jwtKey).macAlgorithm(MacAlgorithm.HS256).build();
    }
}
