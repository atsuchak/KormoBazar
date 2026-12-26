package com.kormobazar.repository;

import com.kormobazar.model.User;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Data access for user accounts. */
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByUsername(String username);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhoneAndIdNot(String phone, Long id);

    /** Waits for a suspension in progress, and a later one waits until this transaction is over. */
    @Query(value = "SELECT suspended_at IS NOT NULL FROM users WHERE id = ?1 FOR KEY SHARE", nativeQuery = true)
    boolean lockAndCheckSuspended(Long id);
}
