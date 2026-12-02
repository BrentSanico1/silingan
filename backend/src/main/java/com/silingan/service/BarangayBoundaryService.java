package com.silingan.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.silingan.exception.ApiException;
import org.springframework.stereotype.Service;

/** Shared GeoJSON Polygon point check used for resident verification and concern pins. */
@Service
public class BarangayBoundaryService {
    private final ObjectMapper objectMapper;

    public BarangayBoundaryService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public boolean contains(double longitude, double latitude, String geoJson) {
        try {
            JsonNode root = objectMapper.readTree(geoJson);
            JsonNode ring = root.path("coordinates").path(0);
            if (!"Polygon".equals(root.path("type").asText()) || !ring.isArray() || ring.size() < 4) {
                throw invalidBoundary();
            }
            boolean inside = false;
            for (int current = 0, previous = ring.size() - 1; current < ring.size(); previous = current++) {
                JsonNode currentPoint = ring.get(current);
                JsonNode previousPoint = ring.get(previous);
                if (!isCoordinate(currentPoint) || !isCoordinate(previousPoint)) throw invalidBoundary();
                double currentLongitude = currentPoint.get(0).asDouble();
                double currentLatitude = currentPoint.get(1).asDouble();
                double previousLongitude = previousPoint.get(0).asDouble();
                double previousLatitude = previousPoint.get(1).asDouble();
                if (isPointOnSegment(longitude, latitude, previousLongitude, previousLatitude,
                        currentLongitude, currentLatitude)) return true;
                boolean crossesLatitude = (currentLatitude > latitude) != (previousLatitude > latitude);
                if (crossesLatitude && longitude < (previousLongitude - currentLongitude)
                        * (latitude - currentLatitude) / (previousLatitude - currentLatitude) + currentLongitude) {
                    inside = !inside;
                }
            }
            return inside;
        } catch (JsonProcessingException ex) {
            throw invalidBoundary();
        }
    }

    private static ApiException invalidBoundary() {
        return ApiException.badRequest("The selected barangay has an invalid location boundary.");
    }

    private static boolean isCoordinate(JsonNode point) {
        return point.isArray() && point.size() >= 2 && point.get(0).isNumber() && point.get(1).isNumber();
    }

    private static boolean isPointOnSegment(double x, double y, double x1, double y1, double x2, double y2) {
        double crossProduct = (y - y1) * (x2 - x1) - (x - x1) * (y2 - y1);
        if (Math.abs(crossProduct) > 1e-10) return false;
        return x >= Math.min(x1, x2) - 1e-10 && x <= Math.max(x1, x2) + 1e-10
                && y >= Math.min(y1, y2) - 1e-10 && y <= Math.max(y1, y2) + 1e-10;
    }
}
