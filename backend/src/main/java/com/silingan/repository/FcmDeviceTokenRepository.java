package com.silingan.repository;

import com.silingan.model.FcmDeviceToken;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface FcmDeviceTokenRepository extends JpaRepository<FcmDeviceToken, Long> {
    Optional<FcmDeviceToken> findByToken(String token);
    java.util.List<FcmDeviceToken> findByUserId(Long userId);
}
