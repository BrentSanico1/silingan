package com.silingan.service;

import com.silingan.dto.ModerationFlagResponse;
import com.silingan.exception.ApiException;
import com.silingan.model.ContentFlag;
import com.silingan.repository.*;
import com.silingan.model.Role;
import com.silingan.model.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

/** FR-048/049 administrator-only review and removal of flagged content. */
@Service
public class ModerationService {
    private final ContentFlagRepository flagRepository;
    private final CommunityPostRepository postRepository;
    private final PostCommentRepository commentRepository;
    private final UserNotificationRepository notificationRepository;
    private final UserService userService;
    public ModerationService(ContentFlagRepository flagRepository, CommunityPostRepository postRepository,
                             PostCommentRepository commentRepository, UserNotificationRepository notificationRepository, UserService userService) {
        this.flagRepository = flagRepository; this.postRepository = postRepository;
        this.commentRepository = commentRepository; this.notificationRepository = notificationRepository;
        this.userService = userService;
    }
    @Transactional(readOnly = true)
    public List<ModerationFlagResponse> queue(String email) {
        User reviewer = reviewer(email);
        return flagRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(flag -> reviewer.getRole() == Role.ADMIN || belongsToBarangay(flag, reviewer))
                .map(ModerationFlagResponse::from).toList();
    }
    @Transactional
    public void removeFlaggedContent(String email, Long flagId) {
        User reviewer = reviewer(email);
        ContentFlag flag = flagRepository.findById(flagId).orElseThrow(() -> ApiException.notFound("Flag not found."));
        if (reviewer.getRole() != Role.ADMIN && !belongsToBarangay(flag, reviewer)) throw ApiException.notFound("Flag not found.");
        if (flag.getPost() != null) {
            Long postId = flag.getPost().getId();
            notificationRepository.deleteByPostId(postId);
            flagRepository.deleteByPostId(postId);
            commentRepository.deleteByPostId(postId);
            postRepository.deleteById(postId);
        } else {
            Long commentId = flag.getComment().getId();
            flagRepository.deleteByCommentId(commentId);
            commentRepository.deleteById(commentId);
        }
    }
    private User reviewer(String email) {
        User user = userService.getByEmail(email);
        if (user.getRole() != Role.ADMIN && user.getRole() != Role.OFFICIAL) {
            throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN, "Only officials and administrators can moderate content.");
        }
        return user;
    }
    private boolean belongsToBarangay(ContentFlag flag, User reviewer) {
        if (reviewer.getBarangay() == null) return false;
        Long flagBarangayId = flag.getPost() != null ? flag.getPost().getBarangay().getId() : flag.getComment().getPost().getBarangay().getId();
        return reviewer.getBarangay().getId().equals(flagBarangayId);
    }
}
