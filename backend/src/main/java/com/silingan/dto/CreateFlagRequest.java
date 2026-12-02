package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateFlagRequest(
        @NotBlank(message = "Choose a reason for this flag.")
        @Pattern(regexp = "SPAM|HARASSMENT|MISINFORMATION|INAPPROPRIATE|OTHER", message = "Choose a valid flag reason.")
        String reason,
        @Size(max = 500, message = "Flag details must be at most 500 characters.")
        String details
) {}
