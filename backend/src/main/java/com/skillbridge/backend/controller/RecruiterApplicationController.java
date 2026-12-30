package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.RecruiterApplicationService;
import com.skillbridge.backend.service.RecruiterApplicantAssistant;
import com.skillbridge.backend.service.RecruiterApplicationService.Application;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
@RequestMapping("/api/recruiters/applications")
public class RecruiterApplicationController {
    private final RecruiterApplicationService applications;
    private final RecruiterApplicantAssistant assistant;

    public RecruiterApplicationController(RecruiterApplicationService applications, RecruiterApplicantAssistant assistant) {
        this.applications = applications;
        this.assistant = assistant;
    }

    public record StatusUpdate(@NotBlank String status, @Size(max = 2000) String message) {}

    public record AssistantQuestion(@NotBlank @Size(max = 1000) String question,
                                    @Size(max = 4) List<@NotBlank @Size(max = 1000) String> previousQuestions) {}

    @PostMapping("/{id}/assistant")
    public ResponseEntity<?> ask(Authentication recruiter, @PathVariable String id,
            @Valid @RequestBody AssistantQuestion request) {
        try {
            return response(assistant.ask(recruiter.getName(), id, request.question(), request.previousQuestions()));
        } catch (ResponseStatusException failure) {
            return ResponseEntity.status(failure.getStatusCode()).cacheControl(CacheControl.noStore())
                    .body(Map.of("message", failure.getReason()));
        }
    }

    @GetMapping
    public ResponseEntity<List<Application>> list(Authentication recruiter, @RequestParam(required = false) String vacancyId) {
        return response(applications.list(recruiter.getName(), vacancyId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Application> get(Authentication recruiter, @PathVariable String id) {
        return response(applications.get(recruiter.getName(), id));
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<byte[]> photo(Authentication recruiter, @PathVariable String id) {
        byte[] photo = applications.applicantPhoto(recruiter.getName(), id);
        if (photo == null) return ResponseEntity.notFound().cacheControl(CacheControl.noStore()).build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_PNG).body(photo);
    }

    @GetMapping("/{id}/submitted-resume/pdf")
    public ResponseEntity<byte[]> submittedResumePdf(Authentication recruiter, @PathVariable String id) {
        byte[] pdf = applications.submittedResumePdf(recruiter.getName(), id);
        if (pdf == null) return ResponseEntity.notFound().cacheControl(CacheControl.noStore()).build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF).body(pdf);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Application> update(Authentication recruiter, @PathVariable String id,
            @Valid @RequestBody StatusUpdate request) {
        return response(applications.update(recruiter.getName(), id, request.status(), request.message()));
    }

    private static <T> ResponseEntity<T> response(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }
}
