package com.skillbridge.backend.dto;

public record GoogleAuthRequest(String credential, String fullName, String phone, String role) {
}
