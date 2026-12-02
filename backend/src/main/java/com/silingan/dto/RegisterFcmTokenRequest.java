package com.silingan.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** The FCM registration token issued to the current browser/device. */
public record RegisterFcmTokenRequest(
        @NotBlank(message = "FCM device token is required.")
        @Size(max = 4096, message = "FCM device token is too long.")
        String token
) {}
