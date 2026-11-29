package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.RegisterRequest;
import com.skillbridge.backend.service.UserService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;

import java.util.Map;

import org.springframework.security.web.csrf.CsrfToken;

import com.skillbridge.backend.dto.LoginRequest;
import com.skillbridge.backend.dto.GoogleAuthRequest;
import com.skillbridge.backend.dto.LoginResponse;
import com.skillbridge.backend.dto.LoginResult;
import com.skillbridge.backend.service.AuthenticationCookieService;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.web.csrf.CookieCsrfTokenRepository;

import com.skillbridge.backend.dto.UserResponse;
import org.springframework.security.core.Authentication;

import com.skillbridge.backend.security.TokenAuthenticationFilter;
import org.springframework.web.bind.annotation.CookieValue;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final AuthenticationCookieService authenticationCookieService;

    public UserController(
            UserService userService,
            AuthenticationCookieService authenticationCookieService) {

        this.userService = userService;
        this.authenticationCookieService = authenticationCookieService;
    }

    @GetMapping("/count")
    public long countUsers() {
        return userService.countUsers();
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(
            @RequestBody RegisterRequest request) {

        userService.register(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(Map.of(
                        "message", "Registration successful."
                ));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        return loginResponse(userService.login(request), HttpStatus.OK, httpRequest, httpResponse);
    }

    @PostMapping("/google/register")
    public ResponseEntity<LoginResponse> registerWithGoogle(
            @RequestBody GoogleAuthRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        return loginResponse(userService.registerWithGoogle(request), HttpStatus.CREATED, httpRequest, httpResponse);
    }

    @PostMapping("/google/login")
    public ResponseEntity<LoginResponse> loginWithGoogle(
            @RequestBody GoogleAuthRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        return loginResponse(userService.loginWithGoogle(request), HttpStatus.OK, httpRequest, httpResponse);
    }

    @PostMapping("/google/link")
    public Map<String, String> linkGoogle(@RequestBody GoogleAuthRequest request, Authentication authentication) {
        userService.linkGoogle(authentication.getName(), request);
        return Map.of("message", "Google account linked.");
    }

    private ResponseEntity<LoginResponse> loginResponse(
            LoginResult result, HttpStatus status,
            HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        ResponseCookie cookie =
                authenticationCookieService.createLoginCookie(
                        result.getToken());

        CookieCsrfTokenRepository csrfRepository =
                CookieCsrfTokenRepository.withHttpOnlyFalse();

        csrfRepository.saveToken(
                null, httpRequest, httpResponse);

        // Add authentication cookie without replacing
        // the existing Set-Cookie header
        httpResponse.addHeader(
                HttpHeaders.SET_COOKIE, cookie.toString());

        return ResponseEntity.status(status)
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(result.getResponse());
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getCurrentUser(
            Authentication authentication) {

        String userId = authentication.getName();

        UserResponse response = userService.getCurrentUser(userId);

        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(response);
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(
            @CookieValue(
                name = TokenAuthenticationFilter.COOKIE_NAME,
                required = false
            ) String token,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        userService.logout(token);

        ResponseCookie cookie =
                authenticationCookieService.clearLoginCookie();

        CookieCsrfTokenRepository csrfRepository =
                CookieCsrfTokenRepository.withHttpOnlyFalse();

        csrfRepository.saveToken(null, httpRequest, httpResponse);

        httpResponse.addHeader(
                HttpHeaders.SET_COOKIE, cookie.toString());

        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(Map.of("message", "Logout successful."));
    }

    // Retrieve CSRF token
    @GetMapping("/csrf")
    public ResponseEntity<Map<String, String>> getCsrfToken(
            CsrfToken csrfToken) {

        return ResponseEntity.ok()
                .header("Cache-Control", "no-store")
                .body(Map.of(
                    "headerName", csrfToken.getHeaderName(),
                    "token", csrfToken.getToken()
                ));
    }
}
