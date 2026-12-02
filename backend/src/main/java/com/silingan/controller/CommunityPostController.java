package com.silingan.controller;

import com.silingan.dto.CreatePostRequest;
import com.silingan.dto.CreateCommentRequest;
import com.silingan.dto.CommentResponse;
import com.silingan.dto.PostResponse;
import com.silingan.dto.UpdateConcernStatusRequest;
import com.silingan.dto.CreateFlagRequest;
import com.silingan.dto.UpdatePostRequest;
import com.silingan.service.CommunityPostService;
import com.silingan.service.ContentFlagService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/** FR-008 creation and the barangay-scoped list used to render created posts. */
@RestController
@RequestMapping("/api/posts")
public class CommunityPostController {
    private final CommunityPostService postService;
    private final ContentFlagService flagService;

    public CommunityPostController(CommunityPostService postService, ContentFlagService flagService) {
        this.postService = postService;
        this.flagService = flagService;
    }

    @PostMapping
    public ResponseEntity<PostResponse> create(Authentication authentication,
                                               @Valid @RequestBody CreatePostRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(postService.toResponse(postService.create(authentication.getName(), request)));
    }

    @PostMapping(value = "/with-photo", consumes = "multipart/form-data")
    public ResponseEntity<PostResponse> createWithPhoto(Authentication authentication,
                                                         @Valid @RequestPart("post") CreatePostRequest request,
                                                         @RequestPart("photo") MultipartFile photo) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(postService.toResponse(postService.createWithPhoto(authentication.getName(), request, photo)));
    }

    @GetMapping
    public ResponseEntity<List<PostResponse>> list(Authentication authentication) {
        return ResponseEntity.ok(postService.listForUserBarangay(authentication.getName()));
    }

    @PostMapping("/{postId}/comments")
    public ResponseEntity<CommentResponse> addComment(Authentication authentication, @PathVariable("postId") Long postId,
                                                      @Valid @RequestBody CreateCommentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(postService.addComment(authentication.getName(), postId, request));
    }

    /** FR-025: only an official from the concern's barangay may change its status. */
    @PatchMapping("/{postId}/concern-status")
    public ResponseEntity<PostResponse> updateConcernStatus(Authentication authentication,
                                                             @PathVariable("postId") Long postId,
                                                             @Valid @RequestBody UpdateConcernStatusRequest request) {
        return ResponseEntity.ok(postService.updateConcernStatus(authentication.getName(), postId, request));
    }

    @PostMapping(value = "/{postId}/photo", consumes = "multipart/form-data")
    public ResponseEntity<PostResponse> uploadPhoto(Authentication authentication, @PathVariable("postId") Long postId,
                                                     @RequestParam("photo") MultipartFile photo) {
        return ResponseEntity.ok(postService.uploadPhoto(authentication.getName(), postId, photo));
    }

    @PostMapping("/{postId}/flags")
    public ResponseEntity<Void> flagPost(Authentication authentication, @PathVariable("postId") Long postId,
                                         @Valid @RequestBody CreateFlagRequest request) {
        flagService.flagPost(authentication.getName(), postId, request);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @PostMapping("/{postId}/comments/{commentId}/flags")
    public ResponseEntity<Void> flagComment(Authentication authentication, @PathVariable("postId") Long postId,
                                            @PathVariable("commentId") Long commentId,
                                            @Valid @RequestBody CreateFlagRequest request) {
        flagService.flagComment(authentication.getName(), postId, commentId, request);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @PatchMapping("/{postId}")
    public ResponseEntity<PostResponse> updateOwnPost(Authentication authentication, @PathVariable("postId") Long postId,
                                                       @Valid @RequestBody UpdatePostRequest request) {
        return ResponseEntity.ok(postService.updateOwnPost(authentication.getName(), postId, request));
    }

    @DeleteMapping("/{postId}")
    public ResponseEntity<Void> deleteOwnPost(Authentication authentication, @PathVariable("postId") Long postId) {
        postService.deleteOwnPost(authentication.getName(), postId);
        return ResponseEntity.noContent().build();
    }
}
