package com.silingan.repository;

import com.silingan.model.UserNotification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserNotificationRepository extends JpaRepository<UserNotification, Long> {
    List<UserNotification> findTop30ByRecipientIdOrderByCreatedAtDesc(Long recipientId);
    Optional<UserNotification> findByIdAndRecipientId(Long id, Long recipientId);
    void deleteByPostId(Long postId);
}
