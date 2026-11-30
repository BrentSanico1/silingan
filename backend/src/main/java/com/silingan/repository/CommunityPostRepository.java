package com.silingan.repository;

import com.silingan.model.CommunityPost;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityPostRepository extends JpaRepository<CommunityPost, Long> {
    List<CommunityPost> findByBarangayIdOrderByCreatedAtDesc(Long barangayId);
}
