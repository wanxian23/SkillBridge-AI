package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.JobSeekerProfile;
import com.skillbridge.backend.service.JobSeekerProfileService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/job-seekers/profile")
public class JobSeekerProfileController {
    private final JobSeekerProfileService profiles;

    public JobSeekerProfileController(JobSeekerProfileService profiles) {
        this.profiles = profiles;
    }

    @GetMapping
    public ResponseEntity<JobSeekerProfile> getProfile(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(profiles.getProfile(authentication.getName()));
    }

    @PutMapping
    public ResponseEntity<JobSeekerProfile> updateProfile(
            Authentication authentication, @Valid @RequestBody JobSeekerProfile profile) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(profiles.updateProfile(authentication.getName(), profile));
    }
}
