package com.silingan.service;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.*;
import com.silingan.model.FcmDeviceToken;
import com.silingan.model.User;
import com.silingan.repository.FcmDeviceTokenRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

/** Sends FCM notifications when FIREBASE_SERVICE_ACCOUNT_JSON is configured. */
@Service
public class FcmPushService {
    private final FcmDeviceTokenRepository tokenRepository;
    private FirebaseMessaging messaging;
    public FcmPushService(FcmDeviceTokenRepository tokenRepository,
                          @Value("${firebase.service-account-json:}") String serviceAccountJson) {
        this.tokenRepository = tokenRepository;
        if (!serviceAccountJson.isBlank()) {
            try {
                FirebaseOptions options = FirebaseOptions.builder().setCredentials(GoogleCredentials.fromStream(
                        new ByteArrayInputStream(serviceAccountJson.getBytes(StandardCharsets.UTF_8)))).build();
                FirebaseApp app = FirebaseApp.getApps().isEmpty() ? FirebaseApp.initializeApp(options) : FirebaseApp.getInstance();
                messaging = FirebaseMessaging.getInstance(app);
            } catch (Exception ignored) { messaging = null; }
        }
    }
    public void send(User recipient, String title, String body) {
        if (messaging == null) return;
        List<String> tokens = tokenRepository.findByUserId(recipient.getId()).stream().map(FcmDeviceToken::getToken).toList();
        if (tokens.isEmpty()) return;
        try { messaging.sendEachForMulticast(MulticastMessage.builder().addAllTokens(tokens).setNotification(Notification.builder().setTitle(title).setBody(body).build()).build()); }
        catch (FirebaseMessagingException ignored) { /* in-app notification remains available */ }
    }
}
