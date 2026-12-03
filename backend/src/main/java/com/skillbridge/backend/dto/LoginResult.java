package com.skillbridge.backend.dto;

public class LoginResult {

    private final String token;
    private final LoginResponse response;

    public LoginResult(
            String token,
            LoginResponse response) {

        this.token = token;
        this.response = response;
    }

    public String getToken() {
        return token;
    }

    public LoginResponse getResponse() {
        return response;
    }
}