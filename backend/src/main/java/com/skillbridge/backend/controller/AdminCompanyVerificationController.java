package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.AdminCompanyVerification.DecisionRequest;
import com.skillbridge.backend.dto.AdminCompanyVerification.MonthlyActivity;
import com.skillbridge.backend.dto.AdminCompanyVerification.Review;
import com.skillbridge.backend.dto.AdminCompanyVerification.Submission;
import com.skillbridge.backend.service.AdminCompanyVerificationService;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/company-verifications")
public class AdminCompanyVerificationController {
    private final AdminCompanyVerificationService verification;

    public AdminCompanyVerificationController(AdminCompanyVerificationService verification) {
        this.verification = verification;
    }

    @GetMapping
    public ResponseEntity<List<Submission>> list() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(verification.list());
    }

    @GetMapping("/activity")
    public ResponseEntity<List<MonthlyActivity>> monthlyActivity() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(verification.monthlyActivity());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Review> get(@PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(verification.review(id));
    }

    @GetMapping("/{id}/evidence/{kind}")
    public ResponseEntity<byte[]> download(@PathVariable String id, @PathVariable String kind) {
        var file = verification.evidence(id, kind);
        String name = file.filename() == null ? "evidence" : file.filename().replaceAll("[\\p{Cntrl}/\\\\]", "_");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(name.isBlank() ? "evidence" : name, StandardCharsets.UTF_8).build().toString())
                .body(file.data());
    }

    @PutMapping("/{id}/decision")
    public ResponseEntity<Review> decide(@PathVariable String id, @RequestBody DecisionRequest request,
                                         Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(verification.decide(id, authentication.getName(), request));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> reviewError(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).cacheControl(CacheControl.noStore())
                .body(Map.of("message", error.getReason()));
    }
}
