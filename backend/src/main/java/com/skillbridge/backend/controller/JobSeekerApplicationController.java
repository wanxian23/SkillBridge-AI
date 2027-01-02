package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.JobSeekerApplicationService;
import com.skillbridge.backend.service.JobSeekerApplicationService.Application;
import com.skillbridge.backend.service.JobSeekerApplicationService.ResumeReview;
import com.skillbridge.backend.service.JobSeekerApplicationService.SalaryExpectation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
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
                             @Valid SalaryExpectation expectedSalary,
                             @NotNull @Size(min = 1, max = 2) List<@NotBlank @Size(max = 2_796_204) String> resumePages) {}

    @GetMapping
    public ResponseEntity<List<Application>> list(Authentication user) {
        return response(applications.list(user.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Application> get(Authentication user, @PathVariable String id) {
        return response(applications.get(user.getName(), id));
    }

    @PostMapping("/{id}/withdraw")
    public ResponseEntity<Application> withdraw(Authentication user, @PathVariable String id) {
        return response(applications.withdraw(user.getName(), id));
    }

    @GetMapping("/resumes/{resumeId}")
    public ResponseEntity<ResumeReview> review(Authentication user, @PathVariable String resumeId) {
        return response(applications.reviewResume(user.getName(), resumeId));
    }

    @GetMapping("/{id}/submitted-resume")
    public ResponseEntity<Map<String, Object>> submittedResume(Authentication user, @PathVariable String id) {
        return response(applications.submittedResume(user.getName(), id));
    }

    @PostMapping
    public ResponseEntity<Application> submit(Authentication user, @Valid @RequestBody Submission request) {
        return response(applications.submit(user.getName(), request.jobId(), request.resumeId(), request.revision(),
                request.expectedSalary(), request.resumePages()));
    }

    @GetMapping("/{id}/submitted-resume/pdf")
    public ResponseEntity<byte[]> submittedResumePdf(Authentication user, @PathVariable String id) {
        byte[] pdf = applications.submittedResumePdf(user.getName(), id);
        if (pdf == null) return ResponseEntity.notFound().cacheControl(CacheControl.noStore()).build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF).body(pdf);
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
