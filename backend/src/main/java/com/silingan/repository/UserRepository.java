package com.silingan.repository;

import com.silingan.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.List;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    List<User> findByBarangayId(Long barangayId);
    long countByRole(com.silingan.model.Role role);
}
