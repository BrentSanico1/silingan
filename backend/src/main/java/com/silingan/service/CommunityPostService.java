package com.silingan.service;

import com.silingan.dto.CreatePostRequest;
import com.silingan.exception.ApiException;
import com.silingan.model.CommunityPost;
import com.silingan.model.PostCategory;
import com.silingan.model.Role;
import com.silingan.model.User;
import com.silingan.repository.CommunityPostRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CommunityPostService {
    private final CommunityPostRepository postRepository;
    private final UserService userService;

    public CommunityPostService(CommunityPostRepository postRepository, UserService userService) {
        this.postRepository = postRepository;
        this.userService = userService;
    }

    @Transactional
    public CommunityPost create(String email, CreatePostRequest request) {
        User author = userService.getByEmail(email);
        if (author.getBarangay() == null) {
            throw ApiException.badRequest("Choose a barangay before creating a post.");
        }
        PostCategory category = PostCategory.valueOf(request.category());
        if (category == PostCategory.ANNOUNCEMENT && author.getRole() != Role.OFFICIAL && author.getRole() != Role.ADMIN) {
            throw ApiException.badRequest("Only officials can create announcements.");
        }
        CommunityPost post = new CommunityPost();
        post.setAuthor(author);
        post.setBarangay(author.getBarangay());
        post.setCategory(category);
        post.setBody(request.body().trim());
        return postRepository.save(post);
    }

    @Transactional(readOnly = true)
    public List<CommunityPost> listForUserBarangay(String email) {
        User user = userService.getByEmail(email);
        if (user.getBarangay() == null) {
            throw ApiException.badRequest("Choose a barangay before viewing posts.");
        }
        return postRepository.findByBarangayIdOrderByCreatedAtDesc(user.getBarangay().getId());
    }
}
