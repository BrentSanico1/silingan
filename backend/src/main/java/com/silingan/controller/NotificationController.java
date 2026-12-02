package com.silingan.controller;

import com.silingan.dto.NotificationResponse;
import com.silingan.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notificationService;
    public NotificationController(NotificationService notificationService) { this.notificationService = notificationService; }

    @GetMapping
    public ResponseEntity<List<NotificationResponse>> list(Authentication authentication) {
        return ResponseEntity.ok(notificationService.list(authentication.getName()));
    }

    @PatchMapping("/{notificationId}/read")
    public ResponseEntity<NotificationResponse> markRead(Authentication authentication,
                                                         @PathVariable("notificationId") Long notificationId) {
        return ResponseEntity.ok(notificationService.markRead(authentication.getName(), notificationId));
    }
}
