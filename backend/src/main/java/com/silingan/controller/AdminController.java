package com.silingan.controller;

import com.silingan.dto.BarangayResponse;
import com.silingan.dto.CreateBarangayRequest;
import com.silingan.model.Barangay;
import com.silingan.service.BarangayService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final BarangayService barangayService;

    public AdminController(BarangayService barangayService) {
        this.barangayService = barangayService;
    }

    /** FR-053: only the ADMIN route can register a selectable barangay. */
    @PostMapping("/barangays")
    public ResponseEntity<BarangayResponse> registerBarangay(@Valid @RequestBody CreateBarangayRequest request) {
        Barangay barangay = barangayService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(BarangayResponse.from(barangay));
    }

    @GetMapping("/dashboard")
    public ResponseEntity<?> getAdminStats() {
        return ResponseEntity.ok(Map.of(
            "title", "System Administrator Console",
            "barangaysCount", 5,
            "totalUsers", 42,
            "pendingVerifications", 3,
            "status", "All systems operational"
        ));
    }
}
