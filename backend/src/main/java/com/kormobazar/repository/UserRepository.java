package com.kormobazar.repository;

import com.kormobazar.model.User;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Data access for user accounts. */
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByUsername(String username);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhoneAndIdNot(String phone, Long id);
}
