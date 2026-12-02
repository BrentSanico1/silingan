package com.silingan.repository;

import com.silingan.model.ContentFlag;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContentFlagRepository extends JpaRepository<ContentFlag, Long> {
    boolean existsByReporterIdAndPostId(Long reporterId, Long postId);
    boolean existsByReporterIdAndCommentId(Long reporterId, Long commentId);
    java.util.List<ContentFlag> findAllByOrderByCreatedAtDesc();
    void deleteByPostId(Long postId);
    void deleteByCommentId(Long commentId);
}
