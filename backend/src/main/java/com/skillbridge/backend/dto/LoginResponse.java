package com.skillbridge.backend.dto;

public class LoginResponse {

    private final String message;
    private final String userId;
    private final String fullName;
    private final String email;
    private final String role;

    public LoginResponse(
            String message,
            String userId,
            String fullName,
            String email,
            String role) {

        this.message = message;
        this.userId = userId;
        this.fullName = fullName;
        this.email = email;
        this.role = role;
    }

    public String getMessage() {
        return message;
    }

    public String getUserId() {
        return userId;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getRole() {
        return role;
    }
}