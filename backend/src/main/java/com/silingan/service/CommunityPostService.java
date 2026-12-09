package com.silingan.service;

import com.silingan.dto.CreatePostRequest;
import com.silingan.dto.CreateCommentRequest;
import com.silingan.dto.CommentResponse;
import com.silingan.dto.PostResponse;
import com.silingan.dto.UpdateConcernStatusRequest;
import com.silingan.dto.UpdatePostRequest;
import com.silingan.exception.ApiException;
import com.silingan.model.CommunityPost;
import com.silingan.model.AnnouncementType;
import com.silingan.model.PostCategory;
import com.silingan.model.ConcernStatus;
import com.silingan.model.Role;
import com.silingan.model.User;
import com.silingan.repository.CommunityPostRepository;
import com.silingan.model.PostComment;
import com.silingan.repository.PostCommentRepository;
import com.silingan.repository.ContentFlagRepository;
import com.silingan.repository.UserNotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.time.Duration;
import java.time.Instant;

@Service
public class CommunityPostService {
    private static final Duration DUPLICATE_CONCERN_WINDOW = Duration.ofMinutes(5);
    private final CommunityPostRepository postRepository;
    private final PostCommentRepository commentRepository;
    private final UserService userService;
    private final BarangayBoundaryService barangayBoundaryService;
    private final PhotoUploadService photoUploadService;
    private final NotificationService notificationService;
    private final ContentFlagRepository flagRepository;
    private final UserNotificationRepository notificationRepository;

    public CommunityPostService(CommunityPostRepository postRepository, PostCommentRepository commentRepository,
                                UserService userService, BarangayBoundaryService barangayBoundaryService,
                                PhotoUploadService photoUploadService, NotificationService notificationService,
                                ContentFlagRepository flagRepository, UserNotificationRepository notificationRepository) {
        this.postRepository = postRepository;
        this.commentRepository = commentRepository;
        this.userService = userService;
        this.barangayBoundaryService = barangayBoundaryService;
        this.photoUploadService = photoUploadService;
        this.notificationService = notificationService;
        this.flagRepository = flagRepository;
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public CommunityPost create(String email, CreatePostRequest request) {
        return createInternal(email, request, null);
    }

    /** FR-022: concern creation is atomic with its mandatory photo upload. */
    @Transactional
    public CommunityPost createWithPhoto(String email, CreatePostRequest request, MultipartFile photo) {
        return createInternal(email, request, photo);
    }

    private CommunityPost createInternal(String email, CreatePostRequest request, MultipartFile photo) {
        User author = userService.getByEmail(email);
        if (author.getBarangay() == null) {
            throw ApiException.badRequest("Choose a barangay before creating a post.");
        }
        PostCategory category = PostCategory.valueOf(request.category());
        AnnouncementType announcementType = null;
        if (category == PostCategory.ANNOUNCEMENT) {
            if (author.getRole() != Role.OFFICIAL) {
                throw ApiException.badRequest("Only officials can create announcements.");
            }
            if (request.title() == null || request.title().isBlank()) {
                throw ApiException.badRequest("Announcement title is required.");
            }
            if (request.announcementType() == null || request.announcementType().isBlank()) {
                throw ApiException.badRequest("Announcement type is required.");
            }
            try {
                announcementType = AnnouncementType.valueOf(request.announcementType());
            } catch (IllegalArgumentException ex) {
                throw ApiException.badRequest("Choose a valid announcement type.");
            }
        }
        if (category == PostCategory.CONCERN && (request.latitude() == null || request.longitude() == null)) {
            throw ApiException.badRequest("Pin the concern location on the map before submitting.");
        }
        if (category == PostCategory.CONCERN && (photo == null || photo.isEmpty())) {
            throw ApiException.badRequest("A concern report requires at least one photo.");
        }
        if (category == PostCategory.CONCERN && postRepository.existsByAuthorIdAndCategoryAndBodyIgnoreCaseAndCreatedAtAfter(
                author.getId(), category, request.body().trim(), Instant.now().minus(DUPLICATE_CONCERN_WINDOW))) {
            throw new ApiException(org.springframework.http.HttpStatus.CONFLICT,
                    "This concern was already submitted recently. Please wait before sending it again.");
        }
        if (category == PostCategory.CONCERN) {
            String boundary = author.getBarangay().getBoundaryGeoJson();
            if (boundary == null || boundary.isBlank()) {
                throw ApiException.badRequest("This barangay does not yet have a location boundary.");
            }
            if (!barangayBoundaryService.contains(request.longitude(), request.latitude(), boundary)) {
                throw ApiException.badRequest("The concern pin must be inside your selected barangay boundary.");
            }
        }
        CommunityPost post = new CommunityPost();
        post.setAuthor(author);
        post.setBarangay(author.getBarangay());
        post.setCategory(category);
        post.setBody(request.body().trim());
        post.setTitle(category == PostCategory.ANNOUNCEMENT ? request.title().trim() : null);
        post.setAnnouncementType(announcementType);
        post.setLatitude(category == PostCategory.CONCERN ? request.latitude() : null);
        post.setLongitude(category == PostCategory.CONCERN ? request.longitude() : null);
        post.setLocationLabel(category == PostCategory.CONCERN ? blankToNull(request.locationLabel()) : null);
        post.setConcernStatus(category == PostCategory.CONCERN ? ConcernStatus.SUBMITTED : null);
        if (photo != null && !photo.isEmpty()) post.setPhotoUrl(photoUploadService.upload(photo));
        CommunityPost saved = postRepository.save(post);
        notificationService.notifyForNewPost(saved);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<PostResponse> listForUserBarangay(String email) {
        User user = userService.getByEmail(email);
        if (user.getBarangay() == null) {
            throw ApiException.badRequest("Choose a barangay before viewing posts.");
        }
        return postRepository.findByBarangayIdOrderByCreatedAtDesc(user.getBarangay().getId()).stream()
                // FR-019: active Emergency Alerts always appear above the normal newest-first feed.
                .sorted((left, right) -> Boolean.compare(
                        right.getAnnouncementType() == AnnouncementType.EMERGENCY_ALERT,
                        left.getAnnouncementType() == AnnouncementType.EMERGENCY_ALERT))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CommentResponse addComment(String email, Long postId, CreateCommentRequest request) {
        User author = userService.getByEmail(email);
        CommunityPost post = postRepository.findById(postId)
                .orElseThrow(() -> ApiException.notFound("Post not found."));
        if (author.getBarangay() == null || !author.getBarangay().getId().equals(post.getBarangay().getId())) {
            throw ApiException.notFound("Post not found.");
        }
        PostComment comment = new PostComment();
        comment.setPost(post);
        comment.setAuthor(author);
        comment.setBody(request.body().trim());
        return CommentResponse.from(commentRepository.save(comment));
    }

    /** FR-025: officials manage statuses only for concerns in their own barangay. */
    @Transactional
    public PostResponse updateConcernStatus(String email, Long postId, UpdateConcernStatusRequest request) {
        User official = userService.getByEmail(email);
        if (official.getRole() != Role.OFFICIAL) {
            throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN,
                    "Only barangay officials can update concern status.");
        }
        CommunityPost concern = postRepository.findById(postId)
                .orElseThrow(() -> ApiException.notFound("Concern not found."));
        if (concern.getCategory() != PostCategory.CONCERN) {
            throw ApiException.badRequest("Only concerns have a status.");
        }
        if (official.getBarangay() == null || !official.getBarangay().getId().equals(concern.getBarangay().getId())) {
            throw ApiException.notFound("Concern not found.");
        }
        concern.setConcernStatus(ConcernStatus.valueOf(request.status()));
        concern.setOfficialRemark(blankToNull(request.remark()));
        CommunityPost saved = postRepository.save(concern);
        notificationService.notifyConcernStatusChanged(saved);
        return toResponse(saved);
    }

    /** FR-030: users can attach one validated image to their own post or concern. */
    @Transactional
    public PostResponse uploadPhoto(String email, Long postId, MultipartFile photo) {
        User author = userService.getByEmail(email);
        CommunityPost post = postRepository.findById(postId)
                .orElseThrow(() -> ApiException.notFound("Post not found."));
        if (!post.getAuthor().getId().equals(author.getId())) {
            throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN,
                    "You can only add a photo to your own post.");
        }
        post.setPhotoUrl(photoUploadService.upload(photo));
        return toResponse(postRepository.save(post));
    }

    /** FR-013/020: authors can edit their own post; announcements retain their required title. */
    @Transactional
    public PostResponse updateOwnPost(String email, Long postId, UpdatePostRequest request) {
        CommunityPost post = ownPost(email, postId);
        post.setBody(request.body().trim());
        if (post.getCategory() == PostCategory.ANNOUNCEMENT) {
            if (request.title() == null || request.title().isBlank()) throw ApiException.badRequest("Announcement title is required.");
            post.setTitle(request.title().trim());
        }
        return toResponse(postRepository.save(post));
    }

    /** FR-013/020: authors can remove their own content and its dependent records. */
    @Transactional
    public void deleteOwnPost(String email, Long postId) {
        ownPost(email, postId);
        notificationRepository.deleteByPostId(postId);
        flagRepository.deleteByPostId(postId);
        commentRepository.deleteByPostId(postId);
        postRepository.deleteById(postId);
    }

    private CommunityPost ownPost(String email, Long postId) {
        User user = userService.getByEmail(email);
        CommunityPost post = postRepository.findById(postId).orElseThrow(() -> ApiException.notFound("Post not found."));
        if (!post.getAuthor().getId().equals(user.getId())) throw new ApiException(org.springframework.http.HttpStatus.FORBIDDEN, "You can only change your own post.");
        return post;
    }

    @Transactional(readOnly = true)
    public PostResponse toResponse(CommunityPost post) {
        List<CommentResponse> comments = commentRepository.findByPostIdOrderByCreatedAtAsc(post.getId()).stream()
                .map(CommentResponse::from)
                .toList();
        return PostResponse.from(post, comments);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
