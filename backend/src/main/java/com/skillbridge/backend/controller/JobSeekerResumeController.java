package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.JobSeekerResumeService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/job-seekers/resumes")
public class JobSeekerResumeController {
    private final JobSeekerResumeService resumes;

    public JobSeekerResumeController(JobSeekerResumeService resumes) {
        this.resumes = resumes;
    }

    @GetMapping
    public ResponseEntity<List<JobSeekerResumeService.Summary>> list(Authentication user) {
        return response(resumes.list(user.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> get(Authentication user, @PathVariable String id) {
        return response(resumes.get(user.getName(), id));
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> create(Authentication user, @RequestBody Map<String, Object> content) {
        return response(resumes.save(user.getName(), null, content));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Map<String, Object>> update(Authentication user, @PathVariable String id,
            @RequestBody Map<String, Object> content) {
        return response(resumes.save(user.getName(), id, content));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication user, @PathVariable String id) {
        resumes.delete(user.getName(), id);
        return ResponseEntity.noContent().build();
    }

    private static <T> ResponseEntity<T> response(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
