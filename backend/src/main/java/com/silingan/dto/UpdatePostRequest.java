package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdatePostRequest(
        @NotBlank(message = "Post content is required.") @Size(max = 2000, message = "Post content must be at most 2,000 characters.") String body,
        @Size(max = 150, message = "Announcement title must be at most 150 characters.") String title
) {}
