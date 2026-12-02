package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Request body for FR-008 categorized community posts. */
public record CreatePostRequest(
        @NotBlank(message = "Post category is required.")
        @Pattern(regexp = "GENERAL|RECOMMENDATION|CONCERN|ANNOUNCEMENT", message = "Choose a valid post category.")
        String category,
        @NotBlank(message = "Post content is required.")
        @Size(max = 2000, message = "Post content must be at most 2,000 characters.")
        String body,
        @Size(max = 150, message = "Announcement title must be at most 150 characters.")
        String title,
        @Size(max = 40, message = "Announcement type is invalid.")
        String announcementType,
        @DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90.")
        @DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90.")
        Double latitude,
        @DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180.")
        @DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180.")
        Double longitude,
        @Size(max = 200, message = "Location label must be at most 200 characters.")
        String locationLabel
) {}
