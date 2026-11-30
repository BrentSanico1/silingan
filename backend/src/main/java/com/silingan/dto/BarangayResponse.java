package com.silingan.dto;

import com.silingan.model.Barangay;

/** Public details needed for an authenticated user to choose a registered barangay. */
public record BarangayResponse(Long id, String name, String description) {
    public static BarangayResponse from(Barangay barangay) {
        return new BarangayResponse(barangay.getId(), barangay.getName(), barangay.getDescription());
    }
}
