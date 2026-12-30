package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.SupportService;
import com.skillbridge.backend.service.SupportService.Category;
import com.skillbridge.backend.service.SupportService.FaqAudience;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
public class SupportController {
    private final SupportService support;

    public SupportController(SupportService support) {
        this.support = support;
    }

    @GetMapping("/api/support/faqs")
    public ResponseEntity<List<SupportService.Faq>> publishedFaqs(Authentication user) {
        boolean recruiter = user.getAuthorities().stream().anyMatch(authority -> "ROLE_R".equals(authority.getAuthority()));
        return noStore(support.publishedFaqs(recruiter ? FaqAudience.RECRUITER : FaqAudience.JOB_SEEKER));
    }

    @PostMapping("/api/support/feedback")
    public ResponseEntity<Map<String, String>> submitFeedback(Authentication user,
            @Valid @RequestBody FeedbackRequest request) {
        String id = support.submitFeedback(user.getName(), request.category(), request.subject(), request.message());
        return noStore(Map.of("id", id));
    }

    @GetMapping("/api/admin/support/feedback")
    public ResponseEntity<SupportService.FeedbackPage> feedback(@RequestParam(defaultValue = "0") int page,
            @RequestParam(required = false) Category category, @RequestParam(required = false) Boolean reviewed) {
        return noStore(support.feedback(Math.max(0, page), category, reviewed));
    }

    @PutMapping("/api/admin/support/feedback/{id}/review")
    public ResponseEntity<Void> setReviewed(@PathVariable String id, @Valid @RequestBody ReviewRequest request) {
        support.setReviewed(id, request.reviewed());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/admin/support/faqs")
    public ResponseEntity<List<SupportService.Faq>> adminFaqs() {
        return noStore(support.allFaqs());
    }

    @PostMapping("/api/admin/support/faqs")
    public ResponseEntity<SupportService.Faq> createFaq(@Valid @RequestBody FaqRequest request) {
        return noStore(support.saveFaq(null, request.question(), request.answer(), request.published(), request.audience()));
    }

    @PutMapping("/api/admin/support/faqs/{id}")
    public ResponseEntity<SupportService.Faq> updateFaq(@PathVariable String id, @Valid @RequestBody FaqRequest request) {
        return noStore(support.saveFaq(id, request.question(), request.answer(), request.published(), request.audience()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> failure(ResponseStatusException failure) {
        return ResponseEntity.status(failure.getStatusCode()).cacheControl(CacheControl.noStore())
                .body(Map.of("message", failure.getReason()));
    }

    private static <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }

    public record FeedbackRequest(@NotNull Category category, @NotBlank @Size(max = 120) String subject,
                                  @NotBlank @Size(max = 4000) String message) {}
    public record ReviewRequest(@NotNull Boolean reviewed) {}
    public record FaqRequest(@NotBlank @Size(max = 180) String question, @NotBlank @Size(max = 4000) String answer,
                             @NotNull Boolean published, @NotNull FaqAudience audience) {}
}
