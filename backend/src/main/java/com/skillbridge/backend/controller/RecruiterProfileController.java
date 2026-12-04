package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.CompanyVerificationResponse;
import com.skillbridge.backend.dto.CompanyVerificationSubmission;
import com.skillbridge.backend.dto.RecruiterProfile;
import com.skillbridge.backend.service.RecruiterProfileService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recruiters")
public class RecruiterProfileController {
    private final RecruiterProfileService recruiters;

    public RecruiterProfileController(RecruiterProfileService recruiters) {
        this.recruiters = recruiters;
    }

    @GetMapping("/profile")
    public ResponseEntity<RecruiterProfile> getProfile(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(recruiters.getProfile(authentication.getName()));
    }

    @PutMapping("/profile")
    public ResponseEntity<RecruiterProfile> updateProfile(
            Authentication authentication, @Valid @RequestBody RecruiterProfile profile) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(recruiters.updateProfile(authentication.getName(), profile));
    }

    @GetMapping("/verification")
    public ResponseEntity<CompanyVerificationResponse> getVerification(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(recruiters.getVerification(authentication.getName()));
    }

    @PutMapping("/verification")
    public ResponseEntity<CompanyVerificationResponse> submitVerification(
            Authentication authentication,
            @Valid @RequestBody CompanyVerificationSubmission submission) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(recruiters.submitVerification(authentication.getName(), submission));
    }
}
