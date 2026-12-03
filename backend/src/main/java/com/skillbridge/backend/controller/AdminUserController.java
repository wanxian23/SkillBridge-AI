package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.AdminUserResponse;
import com.skillbridge.backend.dto.AdminUserStatusRequest;
import com.skillbridge.backend.service.AdminUserService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

// Access is limited to role A by SecurityConfig (/api/admin/**).
@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {

    private final AdminUserService adminUserService;

    public AdminUserController(AdminUserService adminUserService) {
        this.adminUserService = adminUserService;
    }

    @GetMapping
    public ResponseEntity<List<AdminUserResponse>> list(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(adminUserService.list(role, status, q));
    }

    @GetMapping("/{userId}")
    public ResponseEntity<AdminUserResponse> get(@PathVariable String userId) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(adminUserService.get(userId));
    }

    @PutMapping("/{userId}/status")
    public ResponseEntity<AdminUserResponse> changeStatus(
            @PathVariable String userId,
            @RequestBody AdminUserStatusRequest request,
            Authentication authentication) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(adminUserService.changeStatus(authentication.getName(), userId, request));
    }
}
