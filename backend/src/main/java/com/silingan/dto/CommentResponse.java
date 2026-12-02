package com.silingan.dto;

import com.silingan.model.PostComment;

import java.time.Instant;

/** Public comment details rendered below a post. */
public record CommentResponse(Long id, String author, String body, Instant createdAt) {
    public static CommentResponse from(PostComment comment) {
        return new CommentResponse(comment.getId(), comment.getAuthor().getName(),
                comment.getBody(), comment.getCreatedAt());
    }
}
