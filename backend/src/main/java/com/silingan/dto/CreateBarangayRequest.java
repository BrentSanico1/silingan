package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Admin input for a registered barangay and its GeoJSON Polygon boundary. */
public record CreateBarangayRequest(
        @NotBlank(message = "Barangay name is required.")
        @Size(min = 2, max = 120, message = "Barangay name must be 2 to 120 characters.")
        String name,
        @Size(max = 500, message = "Description must be at most 500 characters.")
        String description,
        @NotBlank(message = "A GeoJSON Polygon boundary is required.")
        @Size(max = 15000, message = "Boundary must be at most 15,000 characters.")
        String boundaryGeoJson
) {}
