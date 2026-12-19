package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.JobSeekerApplicationService;
import com.skillbridge.backend.service.JobSeekerApplicationService.Application;
import com.skillbridge.backend.service.JobSeekerApplicationService.ResumeReview;
import com.skillbridge.backend.service.JobSeekerApplicationService.SalaryExpectation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/job-seekers/applications")
public class JobSeekerApplicationController {
    private final JobSeekerApplicationService applications;

    public JobSeekerApplicationController(JobSeekerApplicationService applications) {
        this.applications = applications;
    }

    public record Submission(@NotBlank String jobId, @NotBlank String resumeId, @NotBlank String revision,
                             @Valid SalaryExpectation expectedSalary) {}

    @GetMapping
    public ResponseEntity<List<Application>> list(Authentication user) {
        return response(applications.list(user.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Application> get(Authentication user, @PathVariable String id) {
        return response(applications.get(user.getName(), id));
    }

    @GetMapping("/resumes/{resumeId}")
    public ResponseEntity<ResumeReview> review(Authentication user, @PathVariable String resumeId) {
        return response(applications.reviewResume(user.getName(), resumeId));
    }

    @PostMapping
    public ResponseEntity<Application> submit(Authentication user, @Valid @RequestBody Submission request) {
        return response(applications.submit(user.getName(), request.jobId(), request.resumeId(), request.revision(),
                request.expectedSalary()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> applicationError(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode()).cacheControl(CacheControl.noStore())
                .body(Map.of("message", exception.getReason()));
    }

    private static <T> ResponseEntity<T> response(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }
}
