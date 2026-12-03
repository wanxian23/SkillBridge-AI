package com.skillbridge.backend.dto;

// status must be ACTIVE (restore) or SUSPENDED.
public record AdminUserStatusRequest(String status) {
}
