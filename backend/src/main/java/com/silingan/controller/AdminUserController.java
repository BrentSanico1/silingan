package com.silingan.controller;

import com.silingan.dto.AdminUserResponse;
import com.silingan.dto.UpdateUserRoleRequest;
import com.silingan.service.AdminUserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {
    private final AdminUserService adminUserService;
    public AdminUserController(AdminUserService adminUserService) { this.adminUserService = adminUserService; }
    @GetMapping public ResponseEntity<List<AdminUserResponse>> list() { return ResponseEntity.ok(adminUserService.listUsers()); }
    @PatchMapping("/{userId}/role")
    public ResponseEntity<AdminUserResponse> updateRole(Authentication authentication, @PathVariable("userId") Long userId,
                                                        @Valid @RequestBody UpdateUserRoleRequest request) {
        return ResponseEntity.ok(adminUserService.updateRole(authentication.getName(), userId, request));
    }
}
