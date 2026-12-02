package com.silingan.service;

import com.silingan.dto.NotificationResponse;
import com.silingan.exception.ApiException;
import com.silingan.model.*;
import com.silingan.repository.UserNotificationRepository;
import com.silingan.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.List;

/** FR-036 through FR-038 notification creation and recipient-scoped inbox. */
@Service
public class NotificationService {
    private final UserRepository userRepository;
    private final UserNotificationRepository notificationRepository;
    private final FcmPushService fcmPushService;
    public NotificationService(UserRepository userRepository, UserNotificationRepository notificationRepository, FcmPushService fcmPushService) {
        this.userRepository = userRepository;
        this.notificationRepository = notificationRepository;
        this.fcmPushService = fcmPushService;
    }

    @Transactional
    public void notifyForNewPost(CommunityPost post) {
        NotificationType type = post.getCategory() == PostCategory.ANNOUNCEMENT
                ? NotificationType.OFFICIAL_ANNOUNCEMENT : NotificationType.NEW_POST;
        String title = type == NotificationType.OFFICIAL_ANNOUNCEMENT ? "New official announcement" : "New post in your barangay";
        String message = post.getCategory() == PostCategory.ANNOUNCEMENT ? post.getTitle() : post.getBody();
        for (User resident : userRepository.findByBarangayId(post.getBarangay().getId())) {
            if (!resident.getId().equals(post.getAuthor().getId())) save(resident, post, type, title, message);
        }
    }

    @Transactional
    public void notifyConcernStatusChanged(CommunityPost concern) {
        save(concern.getAuthor(), concern, NotificationType.CONCERN_STATUS, "Concern status updated",
                "Your concern is now " + concern.getConcernStatus().name().replace('_', ' ').toLowerCase() + ".");
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> list(String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> ApiException.notFound("Account not found."));
        return notificationRepository.findTop30ByRecipientIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(NotificationResponse::from).toList();
    }

    @Transactional
    public NotificationResponse markRead(String email, Long id) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> ApiException.notFound("Account not found."));
        UserNotification notification = notificationRepository.findByIdAndRecipientId(id, user.getId())
                .orElseThrow(() -> ApiException.notFound("Notification not found."));
        if (notification.getReadAt() == null) notification.setReadAt(Instant.now());
        return NotificationResponse.from(notificationRepository.save(notification));
    }

    private void save(User recipient, CommunityPost post, NotificationType type, String title, String message) {
        UserNotification item = new UserNotification();
        item.setRecipient(recipient); item.setPost(post); item.setType(type); item.setTitle(title);
        item.setMessage(message.length() > 500 ? message.substring(0, 497) + "..." : message);
        item.setCreatedAt(Instant.now());
        notificationRepository.save(item);
        fcmPushService.send(recipient, title, message);
    }
}
