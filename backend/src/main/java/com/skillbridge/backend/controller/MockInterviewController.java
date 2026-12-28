package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.MockInterviewService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/job-seekers/mock-interview")
public class MockInterviewController {
    private final MockInterviewService interviews;

    public MockInterviewController(MockInterviewService interviews) {
        this.interviews = interviews;
    }

    @PostMapping("/question")
    public ResponseEntity<MockInterviewService.QuestionResponse> question(
            @RequestBody MockInterviewService.QuestionRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(interviews.nextQuestion(request));
    }

    @PostMapping("/feedback")
    public ResponseEntity<MockInterviewService.Report> feedback(
            @RequestBody MockInterviewService.FeedbackRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(interviews.feedback(request));
    }
}
