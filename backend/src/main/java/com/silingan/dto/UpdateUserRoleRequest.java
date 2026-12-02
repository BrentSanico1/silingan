package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UpdateUserRoleRequest(
        @NotBlank(message = "Role is required.")
        @Pattern(regexp = "RESIDENT|OFFICIAL|ADMIN", message = "Choose a valid role.")
        String role
) {}
