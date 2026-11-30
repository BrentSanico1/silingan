package com.silingan.controller;

import com.silingan.dto.CreatePostRequest;
import com.silingan.dto.PostResponse;
import com.silingan.service.CommunityPostService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** FR-008 creation and the barangay-scoped list used to render created posts. */
@RestController
@RequestMapping("/api/posts")
public class CommunityPostController {
    private final CommunityPostService postService;

    public CommunityPostController(CommunityPostService postService) {
        this.postService = postService;
    }

    @PostMapping
    public ResponseEntity<PostResponse> create(Authentication authentication,
                                               @Valid @RequestBody CreatePostRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(PostResponse.from(postService.create(authentication.getName(), request)));
    }

    @GetMapping
    public ResponseEntity<List<PostResponse>> list(Authentication authentication) {
        return ResponseEntity.ok(postService.listForUserBarangay(authentication.getName()).stream()
                .map(PostResponse::from)
                .toList());
    }
}
