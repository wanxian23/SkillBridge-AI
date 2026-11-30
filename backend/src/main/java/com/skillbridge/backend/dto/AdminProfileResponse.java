package com.skillbridge.backend.dto;

import java.time.LocalDateTime;

public record AdminProfileResponse(
        String userId,
        String fullName,
        String email,
        String phone,
        String role,
        String accountStatus,
        LocalDateTime createdAt) {
}
