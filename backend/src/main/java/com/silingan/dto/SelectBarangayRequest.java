package com.silingan.dto;

import jakarta.validation.constraints.NotNull;

/** A new user's chosen registered barangay. Location verification follows in FR-003/004. */
public record SelectBarangayRequest(@NotNull(message = "Barangay selection is required.") Long barangayId) {}
