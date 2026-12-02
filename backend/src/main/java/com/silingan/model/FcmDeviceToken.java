package com.silingan.model;

import jakarta.persistence.*;
import java.time.Instant;

/** A browser/device address registered for future Firebase Cloud Messaging notifications (FR-035). */
@Entity
@Table(name = "fcm_device_tokens", indexes = @Index(name = "idx_fcm_token_user", columnList = "user_id"))
public class FcmDeviceToken {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
    @Column(nullable = false, unique = true, length = 4096)
    private String token;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
