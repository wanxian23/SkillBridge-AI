package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.VacancyModerationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
public class VacancyModerationController {
    private final VacancyModerationService moderation;

    public VacancyModerationController(VacancyModerationService moderation) {
        this.moderation = moderation;
    }

    @PostMapping("/api/job-seekers/vacancies/{id}/reports")
    public ResponseEntity<VacancyModerationService.Submission> report(@PathVariable String id,
            Authentication seeker, @Valid @RequestBody ReportRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(moderation.report(id, seeker.getName(), request.reason()));
    }

    @GetMapping("/api/admin/vacancies")
    public ResponseEntity<List<VacancyModerationService.Listing>> list() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(moderation.list());
    }

    @GetMapping("/api/admin/vacancies/report-trend")
    public ResponseEntity<List<VacancyModerationService.MonthlyReportCount>> reportTrend() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(moderation.reportTrend());
    }

    @GetMapping("/api/admin/vacancies/{id}")
    public ResponseEntity<VacancyModerationService.Review> get(@PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(moderation.get(id));
    }

    @GetMapping("/api/admin/vacancies/{id}/reports")
    public ResponseEntity<VacancyModerationService.ReportPage> reports(@PathVariable String id,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "ALL") VacancyModerationService.ReportScope scope) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(moderation.reports(id, page, scope));
    }

    @PostMapping("/api/admin/vacancies/{id}/deactivate")
    public ResponseEntity<Void> deactivate(@PathVariable String id) {
        moderation.deactivate(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/admin/vacancies/{id}/restore")
    public ResponseEntity<Void> restore(@PathVariable String id, @Valid @RequestBody RestoreRequest request) {
        moderation.restore(id, request.expectedStatus());
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> failure(ResponseStatusException failure) {
        return ResponseEntity.status(failure.getStatusCode()).cacheControl(CacheControl.noStore())
                .body(Map.of("message", failure.getReason()));
    }

    public record ReportRequest(@NotBlank @Size(max = 1000) String reason) {}
    public record RestoreRequest(@NotBlank @Pattern(regexp = "UNDER_REVIEW|INACTIVE") String expectedStatus) {}
}
