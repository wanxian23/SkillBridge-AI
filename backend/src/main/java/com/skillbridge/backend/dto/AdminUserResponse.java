package com.skillbridge.backend.dto;

import java.time.LocalDateTime;

// Never includes the password, login token or Google subject.
public record AdminUserResponse(
        String userId,
        String fullName,
        String email,
        String phone,
        String role,
        String accountStatus,
        String reviewReason,
        LocalDateTime createdAt) {
}
