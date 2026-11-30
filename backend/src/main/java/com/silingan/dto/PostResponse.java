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
        String body,
        String status,
        int likes,
        List<Object> comments
) {
    public record Author(String name, String role, boolean office) {}

    public static PostResponse from(CommunityPost post) {
        boolean official = post.getAuthor().getRole() == Role.OFFICIAL;
        String status = post.getCategory() == PostCategory.CONCERN ? "SUBMITTED" : null;
        return new PostResponse(post.getId(),
                new Author(post.getAuthor().getName(), post.getAuthor().getRole().name(), official),
                post.getCreatedAt(), post.getCategory().getLabel(), post.getBody(), status, 0, List.of());
    }
}
