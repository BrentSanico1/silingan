package com.silingan.dto;

import com.silingan.model.CommunityPost;
import com.silingan.model.PostCategory;
import com.silingan.model.Role;

import java.time.Instant;
import java.util.List;

/** UI-safe representation of a community post. */
public record PostResponse(
        Long id,
        Author author,
        Instant createdAt,
        String category,
        String title,
        String noticeType,
        String body,
        String status,
        Double latitude,
        Double longitude,
        String location,
        String photoUrl,
        boolean pinned,
        String remark,
        int likes,
        List<CommentResponse> comments
) {
    public record Author(String name, String role, boolean office, boolean verified) {}

    public static PostResponse from(CommunityPost post, List<CommentResponse> comments) {
        boolean official = post.getAuthor().getRole() == Role.OFFICIAL;
        String status = post.getConcernStatus() != null ? post.getConcernStatus().name() : null;
        return new PostResponse(post.getId(),
                new Author(post.getAuthor().getName(), post.getAuthor().getRole().name(), official,
                        post.getAuthor().isLocationVerified() || post.getAuthor().isLocationConfirmedByUser()),
                post.getCreatedAt(), post.getCategory().getLabel(), post.getTitle(),
                post.getAnnouncementType() != null ? post.getAnnouncementType().getLabel() : null,
                post.getBody(), status, post.getLatitude(), post.getLongitude(), post.getLocationLabel(), post.getPhotoUrl(),
                post.getAnnouncementType() == com.silingan.model.AnnouncementType.EMERGENCY_ALERT,
                post.getOfficialRemark(),
                0, comments);
    }
}
