package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.RecruiterProfileChange.Decision;
import com.skillbridge.backend.dto.RecruiterProfileChange.Request;
import com.skillbridge.backend.dto.RecruiterProfileChange.Submission;
import com.skillbridge.backend.repository.RecruiterProfileChangeRepository.Evidence;
import com.skillbridge.backend.service.CompanyProfileChangeService;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
public class CompanyProfileChangeController {
    private final CompanyProfileChangeService changes;

    public CompanyProfileChangeController(CompanyProfileChangeService changes) {
        this.changes = changes;
    }

    @GetMapping("/api/recruiters/profile-change-requests/latest")
    public ResponseEntity<Request> latest(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(changes.latest(authentication.getName()));
    }

    @PostMapping("/api/recruiters/profile-change-requests")
    public ResponseEntity<Request> submit(Authentication authentication, @RequestBody Submission input) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(changes.submit(authentication.getName(), input));
    }

    @GetMapping("/api/admin/company-profile-changes")
    public ResponseEntity<List<Request>> list() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(changes.list());
    }

    @GetMapping("/api/admin/company-profile-changes/{id}")
    public ResponseEntity<Request> get(@PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(changes.get(id));
    }

    @GetMapping("/api/admin/company-profile-changes/{id}/evidence/{kind}")
    public ResponseEntity<byte[]> evidence(@PathVariable String id, @PathVariable String kind) {
        Evidence file = changes.evidence(id, kind);
        String filename = file.filename() == null ? "evidence"
                : file.filename().replaceAll("[\\p{Cntrl}/\\\\]", "_");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(filename.isBlank() ? "evidence" : filename, StandardCharsets.UTF_8)
                        .build().toString())
                .body(file.data());
    }

    @PutMapping("/api/admin/company-profile-changes/{id}/decision")
    public ResponseEntity<Request> decide(@PathVariable String id, @RequestBody Decision decision,
                                          Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(changes.decide(id, authentication.getName(), decision));
    }

    @org.springframework.web.bind.annotation.ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> notFound(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).cacheControl(CacheControl.noStore())
                .body(Map.of("message", error.getReason()));
    }
}
