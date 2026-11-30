package com.silingan.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.silingan.dto.CreateBarangayRequest;
import com.silingan.exception.ApiException;
import com.silingan.model.Barangay;
import com.silingan.repository.BarangayRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Business rules for administrator-managed barangays. */
@Service
public class BarangayService {
    private final BarangayRepository barangayRepository;
    private final ObjectMapper objectMapper;

    public BarangayService(BarangayRepository barangayRepository, ObjectMapper objectMapper) {
        this.barangayRepository = barangayRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public Barangay register(CreateBarangayRequest request) {
        String name = request.name().trim();
        if (barangayRepository.findByName(name).isPresent()) {
            throw ApiException.badRequest("A barangay with this name is already registered.");
        }
        validatePolygon(request.boundaryGeoJson());

        Barangay barangay = new Barangay();
        barangay.setName(name);
        barangay.setDescription(blankToNull(request.description()));
        barangay.setBoundaryGeoJson(request.boundaryGeoJson().trim());
        return barangayRepository.save(barangay);
    }

    private void validatePolygon(String geoJson) {
        try {
            JsonNode root = objectMapper.readTree(geoJson);
            if (!"Polygon".equals(root.path("type").asText())) {
                throw ApiException.badRequest("Boundary must be a GeoJSON Polygon.");
            }
            JsonNode rings = root.path("coordinates");
            if (!rings.isArray() || rings.isEmpty() || !rings.get(0).isArray()) {
                throw ApiException.badRequest("Boundary must contain a polygon coordinate ring.");
            }
            JsonNode ring = rings.get(0);
            if (ring.size() < 4) {
                throw ApiException.badRequest("A polygon boundary needs at least four coordinates.");
            }
            for (JsonNode point : ring) validatePoint(point);
            JsonNode first = ring.get(0);
            JsonNode last = ring.get(ring.size() - 1);
            if (first.get(0).asDouble() != last.get(0).asDouble() || first.get(1).asDouble() != last.get(1).asDouble()) {
                throw ApiException.badRequest("The first and last boundary coordinates must be the same.");
            }
        } catch (JsonProcessingException ex) {
            throw ApiException.badRequest("Boundary must be valid GeoJSON.");
        }
    }

    private void validatePoint(JsonNode point) {
        if (!point.isArray() || point.size() < 2 || !point.get(0).isNumber() || !point.get(1).isNumber()) {
            throw ApiException.badRequest("Each boundary coordinate must contain longitude and latitude numbers.");
        }
        double longitude = point.get(0).asDouble();
        double latitude = point.get(1).asDouble();
        if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
            throw ApiException.badRequest("Boundary coordinates are outside valid longitude or latitude ranges.");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
