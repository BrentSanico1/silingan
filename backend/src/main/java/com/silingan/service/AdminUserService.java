package com.silingan.service;

import com.silingan.dto.AdminUserResponse;
import com.silingan.dto.UpdateUserRoleRequest;
import com.silingan.exception.ApiException;
import com.silingan.model.Role;
import com.silingan.model.User;
import com.silingan.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

/** FR-054 administrative role assignment with safeguards against losing all administrators. */
@Service
public class AdminUserService {
    private final UserRepository userRepository;
    public AdminUserService(UserRepository userRepository) { this.userRepository = userRepository; }
    @Transactional(readOnly = true)
    public List<AdminUserResponse> listUsers() {
        return userRepository.findAll().stream().map(AdminUserResponse::from).toList();
    }
    @Transactional
    public AdminUserResponse updateRole(String adminEmail, Long userId, UpdateUserRoleRequest request) {
        User admin = userRepository.findByEmail(adminEmail).orElseThrow(() -> ApiException.notFound("Account not found."));
        User target = userRepository.findById(userId).orElseThrow(() -> ApiException.notFound("User not found."));
        Role next = Role.valueOf(request.role());
        if (admin.getId().equals(target.getId()) && next != Role.ADMIN) {
            throw ApiException.badRequest("You cannot remove your own administrator role.");
        }
        if (target.getRole() == Role.ADMIN && next != Role.ADMIN && userRepository.countByRole(Role.ADMIN) <= 1) {
            throw new ApiException(HttpStatus.CONFLICT, "At least one system administrator is required.");
        }
        target.setRole(next);
        return AdminUserResponse.from(userRepository.save(target));
    }
}
