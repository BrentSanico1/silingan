package com.silingan.service;

import com.silingan.dto.CreateFlagRequest;
import com.silingan.exception.ApiException;
import com.silingan.model.*;
import com.silingan.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;

/** FR-046/047: captures a reason and permits one report per reporter/content item. */
@Service
public class ContentFlagService {
    private final CommunityPostRepository postRepository;
    private final PostCommentRepository commentRepository;
    private final ContentFlagRepository flagRepository;
    private final UserService userService;
    public ContentFlagService(CommunityPostRepository postRepository, PostCommentRepository commentRepository,
                              ContentFlagRepository flagRepository, UserService userService) {
        this.postRepository = postRepository; this.commentRepository = commentRepository;
        this.flagRepository = flagRepository; this.userService = userService;
    }
    @Transactional
    public void flagPost(String email, Long postId, CreateFlagRequest request) {
        User reporter = userService.getByEmail(email);
        CommunityPost post = postRepository.findById(postId).orElseThrow(() -> ApiException.notFound("Post not found."));
        ensureVisibleAndNotOwn(reporter, post.getBarangay(), post.getAuthor(), "post");
        if (flagRepository.existsByReporterIdAndPostId(reporter.getId(), postId)) duplicate();
        save(reporter, post, null, request);
    }
    @Transactional
    public void flagComment(String email, Long postId, Long commentId, CreateFlagRequest request) {
        User reporter = userService.getByEmail(email);
        PostComment comment = commentRepository.findById(commentId).orElseThrow(() -> ApiException.notFound("Comment not found."));
        if (!comment.getPost().getId().equals(postId)) throw ApiException.notFound("Comment not found.");
        ensureVisibleAndNotOwn(reporter, comment.getPost().getBarangay(), comment.getAuthor(), "comment");
        if (flagRepository.existsByReporterIdAndCommentId(reporter.getId(), commentId)) duplicate();
        save(reporter, null, comment, request);
    }
    private void ensureVisibleAndNotOwn(User reporter, Barangay barangay, User author, String type) {
        if (reporter.getBarangay() == null || !reporter.getBarangay().getId().equals(barangay.getId())) throw ApiException.notFound("Content not found.");
        if (reporter.getId().equals(author.getId())) throw ApiException.badRequest("You cannot flag your own " + type + ".");
    }
    private void duplicate() { throw new ApiException(HttpStatus.CONFLICT, "You have already flagged this item."); }
    private void save(User reporter, CommunityPost post, PostComment comment, CreateFlagRequest request) {
        ContentFlag flag = new ContentFlag(); flag.setReporter(reporter); flag.setPost(post); flag.setComment(comment);
        flag.setReason(FlagReason.valueOf(request.reason())); flag.setDetails(request.details() == null || request.details().isBlank() ? null : request.details().trim());
        flag.setCreatedAt(Instant.now()); flagRepository.save(flag);
    }
}
