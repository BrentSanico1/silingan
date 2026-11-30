package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Request body for FR-008 categorized community posts. */
public record CreatePostRequest(
        @NotBlank(message = "Post category is required.")
        @Pattern(regexp = "GENERAL|RECOMMENDATION|CONCERN|ANNOUNCEMENT", message = "Choose a valid post category.")
        String category,
        @NotBlank(message = "Post content is required.")
        @Size(max = 2000, message = "Post content must be at most 2,000 characters.")
        String body
) {}
