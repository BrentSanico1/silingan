package com.silingan.dto;

import com.silingan.model.UserNotification;
import java.time.Instant;

public record NotificationResponse(Long id, Long postId, String type, String title, String message,
                                   Instant createdAt, boolean read) {
    public static NotificationResponse from(UserNotification item) {
        return new NotificationResponse(item.getId(), item.getPost() != null ? item.getPost().getId() : null,
                item.getType().name(), item.getTitle(), item.getMessage(), item.getCreatedAt(), item.getReadAt() != null);
    }
}
