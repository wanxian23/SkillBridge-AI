package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.JobSeekerSavedJobService;
import com.skillbridge.backend.service.JobSeekerSavedJobService.SavedJob;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/job-seekers/saved-jobs")
public class JobSeekerSavedJobController {
    private final JobSeekerSavedJobService jobs;

    public JobSeekerSavedJobController(JobSeekerSavedJobService jobs) {
        this.jobs = jobs;
    }

    @GetMapping
    public ResponseEntity<List<SavedJob>> list(Authentication user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(jobs.list(user.getName()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SavedJob> save(Authentication user, @PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(jobs.save(user.getName(), id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> remove(Authentication user, @PathVariable String id) {
        jobs.remove(user.getName(), id);
        return ResponseEntity.noContent().build();
    }
}
