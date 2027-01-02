package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.RecruiterApplicantReportService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/recruiters/applicant-reports")
public class RecruiterApplicantReportController {
    private final RecruiterApplicantReportService reports;

    public RecruiterApplicantReportController(RecruiterApplicantReportService reports) {
        this.reports = reports;
    }

    @PostMapping("/data")
    public ResponseEntity<RecruiterApplicantReportService.Report> data(Authentication recruiter,
            @Valid @RequestBody ReportRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(reports.report(recruiter.getName(), request.applicationIds(), request.fields()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> failure(ResponseStatusException failure) {
        return ResponseEntity.status(failure.getStatusCode()).cacheControl(CacheControl.noStore())
                .body(Map.of("message", failure.getReason()));
    }

    public record ReportRequest(
            @NotEmpty @Size(max = RecruiterApplicantReportService.MAX_BATCH_SIZE)
            List<@NotBlank @Size(max = 10) String> applicationIds,
            @NotNull @Size(max = 14) List<@NotBlank String> fields) {}
}
