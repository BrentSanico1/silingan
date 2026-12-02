package com.silingan.model;

import jakarta.persistence.*;
import java.time.Instant;

/** Resident report against either one post or one comment. */
@Entity
@Table(name = "content_flags", uniqueConstraints = {
        @UniqueConstraint(name = "uk_flag_reporter_post", columnNames = {"reporter_id", "post_id"}),
        @UniqueConstraint(name = "uk_flag_reporter_comment", columnNames = {"reporter_id", "comment_id"})
})
public class ContentFlag {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(optional = false, fetch = FetchType.LAZY) @JoinColumn(name = "reporter_id", nullable = false) private User reporter;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "post_id") private CommunityPost post;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "comment_id") private PostComment comment;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 30) private FlagReason reason;
    @Column(length = 500) private String details;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
    public Long getId() { return id; }
    public User getReporter() { return reporter; }
    public CommunityPost getPost() { return post; }
    public PostComment getComment() { return comment; }
    public FlagReason getReason() { return reason; }
    public String getDetails() { return details; }
    public Instant getCreatedAt() { return createdAt; }
    public void setReporter(User reporter) { this.reporter = reporter; }
    public void setPost(CommunityPost post) { this.post = post; }
    public void setComment(PostComment comment) { this.comment = comment; }
    public void setReason(FlagReason reason) { this.reason = reason; }
    public void setDetails(String details) { this.details = details; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
