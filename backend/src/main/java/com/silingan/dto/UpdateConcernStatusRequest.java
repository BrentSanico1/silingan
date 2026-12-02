package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Status transition submitted by an official for a concern in their barangay. */
public record UpdateConcernStatusRequest(
        @NotBlank(message = "Concern status is required.")
        @Pattern(regexp = "SUBMITTED|ACKNOWLEDGED|IN_PROGRESS|RESOLVED", message = "Choose a valid concern status.")
        String status,
        @Size(max = 500, message = "Official remark must be at most 500 characters.")
        String remark
) {}
