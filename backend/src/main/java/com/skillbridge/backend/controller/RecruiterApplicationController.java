package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.RecruiterApplicationService;
import com.skillbridge.backend.service.RecruiterApplicationService.Application;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/recruiters/applications")
public class RecruiterApplicationController {
    private final RecruiterApplicationService applications;

    public RecruiterApplicationController(RecruiterApplicationService applications) {
        this.applications = applications;
    }

    public record StatusUpdate(@NotBlank String status) {}

    @GetMapping
    public ResponseEntity<List<Application>> list(Authentication recruiter, @RequestParam(required = false) String vacancyId) {
        return response(applications.list(recruiter.getName(), vacancyId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Application> get(Authentication recruiter, @PathVariable String id) {
        return response(applications.get(recruiter.getName(), id));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Application> update(Authentication recruiter, @PathVariable String id,
            @Valid @RequestBody StatusUpdate request) {
        return response(applications.update(recruiter.getName(), id, request.status()));
    }

    private static <T> ResponseEntity<T> response(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }
}
