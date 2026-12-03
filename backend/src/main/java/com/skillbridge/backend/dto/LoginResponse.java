package com.skillbridge.backend.dto;

public class LoginResponse {

    private final String message;
    private final String userId;
    private final String fullName;
    private final String email;
    private final String role;
    private final boolean verificationRequired;
    private final boolean verificationCodeRequested;

    public LoginResponse(
            String message,
            String userId,
            String fullName,
            String email,
            String role, boolean verificationRequired, boolean verificationCodeRequested) {

        this.message = message;
        this.userId = userId;
        this.fullName = fullName;
        this.email = email;
        this.role = role;
        this.verificationRequired = verificationRequired;
        this.verificationCodeRequested = verificationCodeRequested;
    }

    public boolean isVerificationRequired() {
        return verificationRequired;
    }

    public boolean isVerificationCodeRequested() {
        return verificationCodeRequested;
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
