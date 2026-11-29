package com.skillbridge.backend.service;

import com.skillbridge.backend.security.TokenAuthenticationFilter;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

import java.time.Duration;

@Service
public class AuthenticationCookieService {

    private static final long COOKIE_VALIDITY_HOURS = 24;

    private final boolean secureCookie;

    public AuthenticationCookieService(
            @Value("${app.security.cookie.secure}")
            boolean secureCookie) {

        this.secureCookie = secureCookie;
    }

    // Create authentication cookie during login
    public ResponseCookie createLoginCookie(String token) {

        return ResponseCookie
                .from(
                    TokenAuthenticationFilter.COOKIE_NAME,
                    token)
                .httpOnly(true)
                .secure(secureCookie)
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ofHours(
                        COOKIE_VALIDITY_HOURS))
                .build();
    }

    // Clear authentication cookie during logout
    public ResponseCookie clearLoginCookie() {

        return ResponseCookie
                .from(
                    TokenAuthenticationFilter.COOKIE_NAME,
                    "")
                .httpOnly(true)
                .secure(secureCookie)
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ZERO)
                .build();
    }
}