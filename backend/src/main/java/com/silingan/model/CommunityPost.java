package com.silingan.model;

import jakarta.persistence.*;

import java.time.Instant;

/** A post belongs to both its author and the author's verified barangay. */
@Entity
@Table(name = "community_posts")
public class CommunityPost {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "barangay_id", nullable = false)
    private Barangay barangay;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private PostCategory category;

    @Column(nullable = false, length = 2000)
    private String body;

    @Column(length = 150)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "announcement_type", length = 40)
    private AnnouncementType announcementType;

    /** Map pin saved for concern posts; later boundary validation uses these values. */
    private Double latitude;
    private Double longitude;

    @Column(name = "location_label", length = 200)
    private String locationLabel;

    @Enumerated(EnumType.STRING)
    @Column(name = "concern_status", length = 20)
    private ConcernStatus concernStatus;

    @Column(name = "official_remark", length = 500)
    private String officialRemark;

    @Column(name = "photo_url", length = 1000)
    private String photoUrl;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void setCreatedAt() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public User getAuthor() { return author; }
    public void setAuthor(User author) { this.author = author; }
    public Barangay getBarangay() { return barangay; }
    public void setBarangay(Barangay barangay) { this.barangay = barangay; }
    public PostCategory getCategory() { return category; }
    public void setCategory(PostCategory category) { this.category = category; }
    public String getBody() { return body; }
    public void setBody(String body) { this.body = body; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public AnnouncementType getAnnouncementType() { return announcementType; }
    public void setAnnouncementType(AnnouncementType announcementType) { this.announcementType = announcementType; }
    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }
    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }
    public String getLocationLabel() { return locationLabel; }
    public void setLocationLabel(String locationLabel) { this.locationLabel = locationLabel; }
    public ConcernStatus getConcernStatus() { return concernStatus; }
    public void setConcernStatus(ConcernStatus concernStatus) { this.concernStatus = concernStatus; }
    public String getOfficialRemark() { return officialRemark; }
    public void setOfficialRemark(String officialRemark) { this.officialRemark = officialRemark; }
    public String getPhotoUrl() { return photoUrl; }
    public void setPhotoUrl(String photoUrl) { this.photoUrl = photoUrl; }
    public Instant getCreatedAt() { return createdAt; }
}
