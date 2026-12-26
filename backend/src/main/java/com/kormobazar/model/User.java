package com.kormobazar.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Persistent user account mapped to the PostgreSQL `users` table. */
@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "username", nullable = false, unique = true, length = 50)
    private String username;

    @Column(name = "phone", unique = true, length = 20)
    private String phone;

    /** Where refunds and shares of an advance go. */
    @Column(name = "bkash_number", length = 11)
    private String bkashNumber;

    @Column(name = "email", nullable = false, unique = true, length = 150)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 30)
    private UserRole role;

    @Column(name = "address")
    private String address;

    @Column(name = "profile_image_url")
    private String profileImageUrl;

    @Column(name = "is_otp_verified", nullable = false)
    private boolean otpVerified;

    @Column(name = "is_email_verified", nullable = false)
    private boolean emailVerified;

    @Column(name = "is_address_verified", nullable = false)
    private boolean addressVerified;

    @Column(name = "is_nid_verified", nullable = false)
    private boolean nidVerified;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    // Only written by SQL, so saving a profile at the same moment cannot undo a suspension.
    @Column(name = "suspended_at", insertable = false, updatable = false)
    private OffsetDateTime suspendedAt;

    @Column(name = "suspension_reason", length = 500, insertable = false, updatable = false)
    private String suspensionReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @PrePersist
    void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public int getProfileCompletionPercentage() {
        int score = 0;
        if (fullName != null && !fullName.isBlank()) {
            score += 15;
        }
        if (email != null && !email.isBlank()) {
            score += 10;
        }
        if (emailVerified) {
            score += 20;
        }
        if (phone != null && !phone.isBlank()) {
            score += 15;
        }
        if (address != null && !address.isBlank() && addressVerified) {
            score += 20;
        }
        if (nidVerified) {
            score += 20;
        }
        return score;
    }

    public boolean isProfileCompleted() {
        return getProfileCompletionPercentage() == 100;
    }
}
