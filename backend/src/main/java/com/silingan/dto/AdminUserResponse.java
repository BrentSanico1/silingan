package com.silingan.dto;

import com.silingan.model.User;

public record AdminUserResponse(Long id, String name, String email, String role, String barangayName) {
    public static AdminUserResponse from(User user) {
        return new AdminUserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole().name(),
                user.getBarangay() != null ? user.getBarangay().getName() : null);
    }
}
