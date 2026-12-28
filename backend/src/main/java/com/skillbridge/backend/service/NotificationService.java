package com.skillbridge.backend.service;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {
    private final JdbcTemplate jdbc;
    private final ApplicationEventPublisher events;

    public NotificationService(JdbcTemplate jdbc, ApplicationEventPublisher events) {
        this.jdbc = jdbc;
        this.events = events;
    }

    public record Notification(String id, String title, String message, String link, Instant createdAt,
                               boolean read) {}

    public record Inbox(List<Notification> items, int unreadCount) {}

    @Transactional(readOnly = true)
    public Inbox inbox(String userId) {
        List<Notification> items = jdbc.query("""
                SELECT NotificationID, Title, Message, Link, Created_At, Read_At
                FROM NOTIFICATION
                WHERE USER_UserID = ?
                ORDER BY Created_At DESC, NotificationID DESC
                LIMIT 30
                """, (row, index) -> new Notification(row.getString("NotificationID"),
                row.getString("Title"), row.getString("Message"), row.getString("Link"),
                row.getTimestamp("Created_At").toInstant(), row.getTimestamp("Read_At") != null), userId);
        Integer unread = jdbc.queryForObject("""
                SELECT COUNT(*) FROM NOTIFICATION WHERE USER_UserID = ? AND Read_At IS NULL
                """, Integer.class, userId);
        return new Inbox(items, unread == null ? 0 : unread);
    }

    @Transactional
    public void notifyUser(String userId, String title, String message, String link) {
        var recipient = jdbc.query("SELECT Email FROM `USER` WHERE UserID = ? AND Account_Status = 'ACTIVE'",
                (row, index) -> row.getString("Email"), userId).stream().findFirst().orElse(null);
        if (recipient == null) return;

        jdbc.update("""
                INSERT INTO NOTIFICATION (NotificationID, USER_UserID, Title, Message, Link, Created_At)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6))
                """, UUID.randomUUID().toString(), userId, clip(title, 160), clip(message, 1000), clip(link, 255));
        events.publishEvent(new NotificationEmailRequested(recipient, clip(title, 160), message, link));
    }

    @Transactional
    public void notifyRole(String role, String title, String message, String link) {
        List<String> userIds = jdbc.query("""
                SELECT UserID FROM `USER` WHERE Role = ? AND Account_Status = 'ACTIVE'
                """, (row, index) -> row.getString("UserID"), role);
        userIds.forEach(userId -> notifyUser(userId, title, message, link));
    }

    @Transactional
    public boolean markRead(String userId, String notificationId) {
        return jdbc.update("""
                UPDATE NOTIFICATION SET Read_At = CURRENT_TIMESTAMP(6)
                WHERE NotificationID = ? AND USER_UserID = ? AND Read_At IS NULL
                """, notificationId, userId) > 0;
    }

    @Transactional
    public void markAllRead(String userId) {
        jdbc.update("""
                UPDATE NOTIFICATION SET Read_At = CURRENT_TIMESTAMP(6)
                WHERE USER_UserID = ? AND Read_At IS NULL
                """, userId);
    }

    public record NotificationEmailRequested(String email, String title, String message, String link) {}

    private static String clip(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) return value;
        return value.substring(0, maxLength);
    }
}
