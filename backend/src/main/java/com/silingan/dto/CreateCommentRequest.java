package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Input for a comment created by a verified barangay user. */
public record CreateCommentRequest(
        @NotBlank(message = "Comment content is required.")
        @Size(max = 1000, message = "Comment content must be at most 1,000 characters.")
        String body
) {}
