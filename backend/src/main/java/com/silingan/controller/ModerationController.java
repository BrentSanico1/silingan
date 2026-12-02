package com.silingan.controller;

import com.silingan.dto.ModerationFlagResponse;
import com.silingan.service.ModerationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import java.util.List;

@RestController
@RequestMapping("/api/moderation")
public class ModerationController {
    private final ModerationService moderationService;
    public ModerationController(ModerationService moderationService) { this.moderationService = moderationService; }
    @GetMapping("/flags") public ResponseEntity<List<ModerationFlagResponse>> queue(Authentication authentication) {
        return ResponseEntity.ok(moderationService.queue(authentication.getName()));
    }
    @DeleteMapping("/flags/{flagId}/content") public ResponseEntity<Void> remove(Authentication authentication, @PathVariable("flagId") Long flagId) {
        moderationService.removeFlaggedContent(authentication.getName(), flagId);
        return ResponseEntity.noContent().build();
    }
}
