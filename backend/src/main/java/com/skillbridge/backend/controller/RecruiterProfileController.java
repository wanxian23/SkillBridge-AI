package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.CompanyVerificationResponse;
import com.skillbridge.backend.dto.CompanyVerificationSubmission;
import com.skillbridge.backend.dto.RecruiterProfile;
import com.skillbridge.backend.service.RecruiterProfileService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.Map;

@RestController
@RequestMapping("/api/recruiters")
public class RecruiterProfileController {
    private static final Map<String, MediaType> PREVIEW_TYPES = Map.of(
            "application/pdf", MediaType.APPLICATION_PDF,
            "image/png", MediaType.IMAGE_PNG,
            "image/jpeg", MediaType.IMAGE_JPEG);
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

    @GetMapping("/verification/evidence/{kind}")
    public ResponseEntity<byte[]> previewEvidence(Authentication authentication, @PathVariable String kind) {
        var file = recruiters.getVerificationEvidence(authentication.getName(), kind);
        String name = file.filename() == null ? "evidence" : file.filename().replaceAll("[\\p{Cntrl}/\\\\]", "_");
        MediaType previewType = file.contentType() == null ? null : PREVIEW_TYPES.get(file.contentType());
        var disposition = previewType == null ? ContentDisposition.attachment() : ContentDisposition.inline();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(previewType == null ? MediaType.APPLICATION_OCTET_STREAM : previewType)
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition
                        .filename(name.isBlank() ? "evidence" : name, StandardCharsets.UTF_8).build().toString())
                .body(file.data());
    }

    @PutMapping("/verification")
    public ResponseEntity<CompanyVerificationResponse> submitVerification(
            Authentication authentication,
            @Valid @RequestBody CompanyVerificationSubmission submission) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(recruiters.submitVerification(authentication.getName(), submission));
    }
}
