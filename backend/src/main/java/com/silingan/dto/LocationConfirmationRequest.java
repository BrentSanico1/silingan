package com.silingan.dto;

import jakarta.validation.constraints.AssertTrue;

/** Explicit resident confirmation used when browser GPS cannot verify the boundary. */
public record LocationConfirmationRequest(
        @AssertTrue(message = "You must confirm that you belong to the selected barangay.")
        Boolean confirmed
) {}
