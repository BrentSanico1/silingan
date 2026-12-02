package com.silingan.dto;

import com.silingan.model.ContentFlag;
import java.time.Instant;

/** Safe queue item used by system administrators to review reported content. */
public record ModerationFlagResponse(Long id, String contentType, Long contentId, String contentAuthor,
                                     String contentPreview, String reason, String details,
                                     String reporter, Instant createdAt) {
    public static ModerationFlagResponse from(ContentFlag flag) {
        if (flag.getPost() != null) {
            return new ModerationFlagResponse(flag.getId(), "POST", flag.getPost().getId(), flag.getPost().getAuthor().getName(),
                    flag.getPost().getBody(), flag.getReason().name(), flag.getDetails(), flag.getReporter().getName(), flag.getCreatedAt());
        }
        return new ModerationFlagResponse(flag.getId(), "COMMENT", flag.getComment().getId(), flag.getComment().getAuthor().getName(),
                flag.getComment().getBody(), flag.getReason().name(), flag.getDetails(), flag.getReporter().getName(), flag.getCreatedAt());
    }
}
