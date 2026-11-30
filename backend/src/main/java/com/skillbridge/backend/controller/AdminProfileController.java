package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.AdminProfileResponse;
import com.skillbridge.backend.dto.AdminProfileUpdateRequest;
import com.skillbridge.backend.service.AdminProfileService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// Access is limited to role A by SecurityConfig (/api/admin/**).
@RestController
@RequestMapping("/api/admin/profile")
public class AdminProfileController {

    private final AdminProfileService adminProfileService;

    public AdminProfileController(AdminProfileService adminProfileService) {
        this.adminProfileService = adminProfileService;
    }

    @GetMapping
    public ResponseEntity<AdminProfileResponse> getProfile(Authentication authentication) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(adminProfileService.getProfile(authentication.getName()));
    }

    @PutMapping
    public ResponseEntity<AdminProfileResponse> updateProfile(
            @RequestBody AdminProfileUpdateRequest request,
            Authentication authentication) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(adminProfileService.updateProfile(authentication.getName(), request));
    }
}
