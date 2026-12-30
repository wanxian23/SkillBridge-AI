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
    private static final int PAGE_SIZE = 30;
    private final JdbcTemplate jdbc;
    private final ApplicationEventPublisher events;

    public NotificationService(JdbcTemplate jdbc, ApplicationEventPublisher events) {
        this.jdbc = jdbc;
        this.events = events;
    }

    public record Notification(String id, String title, String message, String link, Instant createdAt,
                               boolean read) {}

    public record Inbox(List<Notification> items, int unreadCount, boolean hasMore) {}

    @Transactional(readOnly = true)
    public Inbox inbox(String userId, int page, Boolean read) {
        String readFilter = read == null ? "" : read ? " AND Read_At IS NOT NULL" : " AND Read_At IS NULL";
        List<Notification> items = jdbc.query("""
                SELECT NotificationID, Title, Message, Link, Created_At, Read_At
                FROM NOTIFICATION
                WHERE USER_UserID = ?
                """ + readFilter + " " + """
                ORDER BY Created_At DESC, NotificationID DESC
                LIMIT ? OFFSET ?
                """, (row, index) -> new Notification(row.getString("NotificationID"),
                row.getString("Title"), row.getString("Message"), row.getString("Link"),
                row.getTimestamp("Created_At").toInstant(), row.getTimestamp("Read_At") != null),
                userId, PAGE_SIZE + 1, (long) Math.max(page, 0) * PAGE_SIZE);
        Integer unread = jdbc.queryForObject("""
                SELECT COUNT(*) FROM NOTIFICATION WHERE USER_UserID = ? AND Read_At IS NULL
                """, Integer.class, userId);
        boolean hasMore = items.size() > PAGE_SIZE;
        return new Inbox(hasMore ? items.subList(0, PAGE_SIZE) : items, unread == null ? 0 : unread, hasMore);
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
    public boolean markUnread(String userId, String notificationId) {
        return jdbc.update("""
                UPDATE NOTIFICATION SET Read_At = NULL
                WHERE NotificationID = ? AND USER_UserID = ? AND Read_At IS NOT NULL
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
