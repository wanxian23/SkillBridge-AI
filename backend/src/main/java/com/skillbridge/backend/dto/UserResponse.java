package com.skillbridge.backend.dto;

public class UserResponse {

    private final String userId;
    private final String fullName;
    private final String email;
    private final String role;
    private final boolean googleLinked;

    public UserResponse(String userId, String fullName,
                        String email, String role, boolean googleLinked) {
        this.userId = userId;
        this.fullName = fullName;
        this.email = email;
        this.role = role;
        this.googleLinked = googleLinked;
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

    public boolean isGoogleLinked() {
        return googleLinked;
    }
}
