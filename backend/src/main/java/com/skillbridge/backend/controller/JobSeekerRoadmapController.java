package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.JobSeekerRoadmap;
import com.skillbridge.backend.service.JobSeekerRoadmapService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/job-seekers/roadmaps")
public class JobSeekerRoadmapController {
    private final JobSeekerRoadmapService roadmaps;

    public JobSeekerRoadmapController(JobSeekerRoadmapService roadmaps) {
        this.roadmaps = roadmaps;
    }

    @GetMapping
    public ResponseEntity<List<JobSeekerRoadmap.Summary>> list(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(roadmaps.list(authentication.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<JobSeekerRoadmap> get(Authentication authentication, @PathVariable String id) {
        return response(roadmaps.get(authentication.getName(), id));
    }

    @PostMapping("/vacancies/{vacancyId}")
    public ResponseEntity<JobSeekerRoadmap> generate(Authentication authentication, @PathVariable String vacancyId) {
        return response(roadmaps.generate(authentication.getName(), vacancyId));
    }

    @PostMapping("/{id}/refresh")
    public ResponseEntity<JobSeekerRoadmap> refresh(Authentication authentication, @PathVariable String id) {
        return response(roadmaps.refresh(authentication.getName(), id));
    }

    @PutMapping("/{id}/activities/{resourceId}")
    public ResponseEntity<JobSeekerRoadmap> updateProgress(Authentication authentication, @PathVariable String id,
            @PathVariable String resourceId, @RequestBody JobSeekerRoadmap.Progress progress) {
        return response(roadmaps.updateProgress(authentication.getName(), id, resourceId, progress.status()));
    }

    private static ResponseEntity<JobSeekerRoadmap> response(JobSeekerRoadmap roadmap) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(roadmap);
    }
}
