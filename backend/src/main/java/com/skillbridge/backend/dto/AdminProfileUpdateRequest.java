package com.skillbridge.backend.dto;

public record AdminProfileUpdateRequest(
        String fullName,
        String phone) {
}
