package com.silingan.repository;

import com.silingan.model.CommunityPost;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.time.Instant;
import com.silingan.model.PostCategory;

public interface CommunityPostRepository extends JpaRepository<CommunityPost, Long> {
    List<CommunityPost> findByBarangayIdOrderByCreatedAtDesc(Long barangayId);
    boolean existsByAuthorIdAndCategoryAndBodyIgnoreCaseAndCreatedAtAfter(Long authorId, PostCategory category,
                                                                            String body, Instant createdAt);
}
