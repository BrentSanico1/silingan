package com.silingan.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.silingan.dto.ChangePasswordRequest;
import com.silingan.dto.LocationConfirmationRequest;
import com.silingan.dto.LocationVerificationRequest;
import com.silingan.dto.SelectBarangayRequest;
import com.silingan.dto.UpdateProfileRequest;
import com.silingan.exception.ApiException;
import com.silingan.model.Barangay;
import com.silingan.model.User;
import com.silingan.repository.BarangayRepository;
import com.silingan.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Profile and password operations for the signed-in user. Every method takes the email
 * from the verified JWT, never a user id from the request, so a user can only ever read
 * or change their own account.
 */
@Service
public class UserService {

    private final UserRepository userRepository;
    private final BarangayRepository barangayRepository;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicy passwordPolicy;
    private final ObjectMapper objectMapper;

    public UserService(UserRepository userRepository, BarangayRepository barangayRepository,
                       PasswordEncoder passwordEncoder, PasswordPolicy passwordPolicy, ObjectMapper objectMapper) {
        this.userRepository = userRepository;
        this.barangayRepository = barangayRepository;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicy = passwordPolicy;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public User getByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> ApiException.notFound("Account not found."));
    }

    @Transactional
    public User updateProfile(String email, UpdateProfileRequest request) {
        User user = getByEmail(email);
        user.setName(request.getName());
        user.setContactNumber(blankToNull(request.getContactNumber()));
        user.setAddress(blankToNull(request.getAddress()));
        user.setBio(blankToNull(request.getBio()));
        user.setUpdatedAt(Instant.now());
        return userRepository.save(user);
    }

    /**
     * FR-003: compares the device location with the selected boundary. An outside
     * point is kept as unverified so the UI can offer a resident-confirmation fallback.
     */
    @Transactional
    public User verifyLocation(String email, LocationVerificationRequest request) {
        User user = getByEmail(email);
        Barangay barangay = user.getBarangay();
        if (barangay == null) {
            throw ApiException.badRequest("Choose a barangay before verifying your location.");
        }
        if (barangay.getBoundaryGeoJson() == null || barangay.getBoundaryGeoJson().isBlank()) {
            throw ApiException.badRequest("This barangay does not yet have a location boundary.");
        }
        user.setLatitude(request.latitude());
        user.setLongitude(request.longitude());
        user.setLocationVerified(isPointInsidePolygon(request.longitude(), request.latitude(), barangay.getBoundaryGeoJson()));
        user.setLocationConfirmedByUser(false);
        user.setUpdatedAt(Instant.now());
        return userRepository.save(user);
    }

    /** Allows a resident to confirm their barangay when GPS permission or accuracy is unavailable. */
    @Transactional
    public User confirmBarangayResidency(String email, LocationConfirmationRequest request) {
        User user = getByEmail(email);
        if (user.getBarangay() == null) {
            throw ApiException.badRequest("Choose a barangay before confirming residency.");
        }
        user.setLocationConfirmedByUser(true);
        user.setUpdatedAt(Instant.now());
        return userRepository.save(user);
    }

    /**
     * Records a new user's barangay choice. FR-003/004 subsequently verifies the location;
     * this method deliberately does not mark the account as verified.
     */
    @Transactional
    public User selectBarangay(String email, SelectBarangayRequest request) {
        User user = getByEmail(email);
        if (user.getBarangay() != null) {
            throw ApiException.badRequest("Your barangay has already been selected.");
        }
        Barangay barangay = barangayRepository.findById(request.barangayId())
                .orElseThrow(() -> ApiException.notFound("The selected barangay is not registered."));
        user.setBarangay(barangay);
        user.setLocationVerified(false);
        user.setLocationConfirmedByUser(false);
        user.setUpdatedAt(Instant.now());
        return userRepository.save(user);
    }

    /** Lets an unverified user return to the registered-barangay list during onboarding. */
    @Transactional
    public User clearUnverifiedBarangay(String email) {
        User user = getByEmail(email);
        if (user.isLocationVerified() || user.isLocationConfirmedByUser()) {
            throw ApiException.badRequest("Your verified barangay cannot be changed.");
        }
        user.setBarangay(null);
        user.setLatitude(null);
        user.setLongitude(null);
        user.setLocationVerified(false);
        user.setLocationConfirmedByUser(false);
        user.setUpdatedAt(Instant.now());
        return userRepository.save(user);
    }

    /**
     * Verifies the current password, stores the BCrypt hash of the new one, and bumps the
     * token version so every JWT issued under the old password is rejected.
     */
    @Transactional
    public User changePassword(String email, ChangePasswordRequest request) {
        User user = getByEmail(email);
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        }
        passwordPolicy.validateNewWithConfirmation(request.getNewPassword(), request.getConfirmPassword());
        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            throw ApiException.badRequest("New password must be different from your current password.");
        }
        applyNewPassword(user, request.getNewPassword());
        return userRepository.save(user);
    }

    /** Shared by change password and reset password. */
    void applyNewPassword(User user, String rawPassword) {
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setTokenVersion(user.getTokenVersion() + 1);
        user.setPasswordChangedAt(Instant.now());
    }

    private boolean isPointInsidePolygon(double longitude, double latitude, String geoJson) {
        try {
            JsonNode root = objectMapper.readTree(geoJson);
            JsonNode ring = root.path("coordinates").path(0);
            if (!"Polygon".equals(root.path("type").asText()) || !ring.isArray() || ring.size() < 4) {
                throw ApiException.badRequest("The selected barangay has an invalid location boundary.");
            }

            boolean inside = false;
            for (int current = 0, previous = ring.size() - 1; current < ring.size(); previous = current++) {
                JsonNode currentPoint = ring.get(current);
                JsonNode previousPoint = ring.get(previous);
                if (!isCoordinate(currentPoint) || !isCoordinate(previousPoint)) {
                    throw ApiException.badRequest("The selected barangay has an invalid location boundary.");
                }
                double currentLongitude = currentPoint.get(0).asDouble();
                double currentLatitude = currentPoint.get(1).asDouble();
                double previousLongitude = previousPoint.get(0).asDouble();
                double previousLatitude = previousPoint.get(1).asDouble();

                if (isPointOnSegment(longitude, latitude, previousLongitude, previousLatitude,
                        currentLongitude, currentLatitude)) {
                    return true;
                }
                boolean crossesLatitude = (currentLatitude > latitude) != (previousLatitude > latitude);
                if (crossesLatitude && longitude < (previousLongitude - currentLongitude)
                        * (latitude - currentLatitude) / (previousLatitude - currentLatitude) + currentLongitude) {
                    inside = !inside;
                }
            }
            return inside;
        } catch (JsonProcessingException ex) {
            throw ApiException.badRequest("The selected barangay has an invalid location boundary.");
        }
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

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
