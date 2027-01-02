package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.NotificationService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notifications;
    private final boolean demoEnabled;

    public NotificationController(NotificationService notifications,
            @Value("${app.notifications.demo-enabled:false}") boolean demoEnabled) {
        this.notifications = notifications;
        this.demoEnabled = demoEnabled;
    }

    @GetMapping
    public ResponseEntity<NotificationService.Inbox> inbox(Authentication user,
            @RequestParam(defaultValue = "0") int page, @RequestParam(required = false) Boolean read) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(notifications.inbox(user.getName(), page, read));
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<Map<String, Boolean>> markRead(Authentication user, @PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(Map.of("updated", notifications.markRead(user.getName(), id)));
    }

    @PutMapping("/{id}/unread")
    public ResponseEntity<Map<String, Boolean>> markUnread(Authentication user, @PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(Map.of("updated", notifications.markUnread(user.getName(), id)));
    }

    @PutMapping("/read-all")
    public ResponseEntity<Void> markAllRead(Authentication user) {
        notifications.markAllRead(user.getName());
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @PostMapping("/demo")
    public ResponseEntity<Void> sendDemo(Authentication user) {
        if (!demoEnabled) return ResponseEntity.notFound().build();
        notifications.notifyUser(user.getName(), "Test notification",
                "This sample confirms that SkillBridge AI created an in-app notification and queued an email. Check your inbox, or Mailpit if local email preview is enabled.",
                null);
        return ResponseEntity.accepted().cacheControl(CacheControl.noStore()).build();
    }
}
