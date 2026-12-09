package com.silingan.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import com.silingan.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;
import java.util.Set;

/** FR-030/031: server-side Cloudinary upload with a strict image allow-list. */
@Service
public class PhotoUploadService {
    private static final Logger log = LoggerFactory.getLogger(PhotoUploadService.class);
    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;
    private final int timeoutMs;

    public PhotoUploadService(@Value("${cloudinary.cloud-name:}") String cloudName,
                              @Value("${cloudinary.api-key:}") String apiKey,
                              @Value("${cloudinary.api-secret:}") String apiSecret,
                              @Value("${cloudinary.timeout-ms:15000}") int timeoutMs) {
        this.cloudName = cloudName;
        this.apiKey = apiKey;
        this.apiSecret = apiSecret;
        this.timeoutMs = Math.max(1000, timeoutMs);
    }

    public String upload(MultipartFile file) {
        validate(file);
        if (cloudName.isBlank() || apiKey.isBlank() || apiSecret.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Photo uploads are not configured yet. Add the Cloudinary environment variables to the backend.");
        }
        try {
            Cloudinary cloudinary = new Cloudinary(ObjectUtils.asMap(
                    "cloud_name", cloudName, "api_key", apiKey, "api_secret", apiSecret,
                    "secure", true, "timeout", timeoutMs));
            @SuppressWarnings("unchecked")
            Map<String, Object> result = cloudinary.uploader().upload(file.getBytes(), ObjectUtils.asMap(
                    "folder", "silingan/posts", "resource_type", "image"));
            Object secureUrl = result.get("secure_url");
            if (secureUrl == null || secureUrl.toString().isBlank()) {
                log.error("Cloudinary upload completed without a secure URL");
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Photo upload failed. Please try again.");
            }
            return secureUrl.toString();
        } catch (IOException | RuntimeException ex) {
            if (ex instanceof ApiException apiException) throw apiException;
            log.warn("Cloudinary photo upload failed: {}", ex.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Photo upload failed. Please try again.");
        }
    }

    private static void validate(MultipartFile file) {
        if (file == null || file.isEmpty()) throw ApiException.badRequest("Choose a photo to upload.");
        if (!ALLOWED_TYPES.contains(file.getContentType())) {
            throw ApiException.badRequest("Only JPG, PNG, and WebP images are allowed.");
        }
        if (file.getSize() > MAX_BYTES) throw ApiException.badRequest("Photo must be 5 MB or smaller.");
    }
}
