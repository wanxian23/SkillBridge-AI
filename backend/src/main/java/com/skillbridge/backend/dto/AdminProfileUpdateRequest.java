package com.skillbridge.backend.dto;

// phone is optional: when it is null the saved phone number is left unchanged.
public record AdminProfileUpdateRequest(
        String fullName,
        String email,
        String phone) {
}
