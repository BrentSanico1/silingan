package com.silingan.controller;

import com.silingan.dto.BarangayResponse;
import com.silingan.repository.BarangayRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.List;

/** Lists barangays that have already been registered by the platform administrator. */
@RestController
@RequestMapping("/api/barangays")
public class BarangayController {
    private final BarangayRepository barangayRepository;

    public BarangayController(BarangayRepository barangayRepository) {
        this.barangayRepository = barangayRepository;
    }

    @GetMapping
    public ResponseEntity<List<BarangayResponse>> listRegisteredBarangays() {
        List<BarangayResponse> barangays = barangayRepository.findAll().stream()
                .sorted(Comparator.comparing(barangay -> barangay.getName(), String.CASE_INSENSITIVE_ORDER))
                .map(BarangayResponse::from)
                .toList();
        return ResponseEntity.ok(barangays);
    }
}
