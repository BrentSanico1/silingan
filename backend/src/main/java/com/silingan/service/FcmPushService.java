package com.silingan.service;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.*;
import com.silingan.model.FcmDeviceToken;
import com.silingan.model.User;
import com.silingan.repository.FcmDeviceTokenRepository;
import org.springframework.beans.factory.annotation.Value;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

/** Sends FCM notifications when FIREBASE_SERVICE_ACCOUNT_JSON is configured. */
@Service
public class FcmPushService {
    private static final Logger log = LoggerFactory.getLogger(FcmPushService.class);
    private final FcmDeviceTokenRepository tokenRepository;
    private FirebaseMessaging messaging;
    public FcmPushService(FcmDeviceTokenRepository tokenRepository,
                          @Value("${firebase.service-account-json:}") String serviceAccountJson,
                          @Value("${firebase.timeout-ms:10000}") int timeoutMs) {
        this.tokenRepository = tokenRepository;
        if (!serviceAccountJson.isBlank()) {
            try {
                int safeTimeoutMs = Math.max(1000, timeoutMs);
                FirebaseOptions options = FirebaseOptions.builder()
                        .setCredentials(GoogleCredentials.fromStream(
                                new ByteArrayInputStream(serviceAccountJson.getBytes(StandardCharsets.UTF_8))))
                        .setConnectTimeout(safeTimeoutMs)
                        .setReadTimeout(safeTimeoutMs)
                        .setWriteTimeout(safeTimeoutMs)
                        .build();
                FirebaseApp app = FirebaseApp.getApps().isEmpty() ? FirebaseApp.initializeApp(options) : FirebaseApp.getInstance();
                messaging = FirebaseMessaging.getInstance(app);
            } catch (Exception ex) {
                messaging = null;
                log.warn("Firebase Cloud Messaging is unavailable; in-app notifications will still be saved: {}", ex.getMessage());
            }
        }
    }
    public void send(User recipient, String title, String body) {
        if (messaging == null) return;
        List<String> tokens = tokenRepository.findByUserId(recipient.getId()).stream().map(FcmDeviceToken::getToken).toList();
        if (tokens.isEmpty()) return;
        try {
            BatchResponse response = messaging.sendEachForMulticast(MulticastMessage.builder().addAllTokens(tokens)
                    .setNotification(Notification.builder().setTitle(title).setBody(body).build()).build());
            if (response.getFailureCount() > 0) {
                log.warn("Firebase Cloud Messaging could not deliver {} notification(s)", response.getFailureCount());
            }
        } catch (FirebaseMessagingException | RuntimeException ex) {
            log.warn("Firebase Cloud Messaging send failed; in-app notification remains available: {}", ex.getMessage());
        }
    }
}
