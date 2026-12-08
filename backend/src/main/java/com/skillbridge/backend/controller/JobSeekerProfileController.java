package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.JobSeekerProfile;
import com.skillbridge.backend.dto.SkillResponse;
import com.skillbridge.backend.service.JobSeekerProfileService;
import com.skillbridge.backend.service.SkillService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/job-seekers/profile")
public class JobSeekerProfileController {
    private final JobSeekerProfileService profiles;
    private final SkillService skills;

    public JobSeekerProfileController(JobSeekerProfileService profiles, SkillService skills) {
        this.profiles = profiles;
        this.skills = skills;
    }

    @GetMapping("/skills")
    public ResponseEntity<List<SkillResponse>> listSkills() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(skills.list(null, null));
    }

    @GetMapping
    public ResponseEntity<JobSeekerProfile> getProfile(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(profiles.getProfile(authentication.getName()));
    }

    @GetMapping("/photo")
    public ResponseEntity<byte[]> getPhoto(Authentication authentication) {
        byte[] photo = profiles.getPhoto(authentication.getName());
        if (photo == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.IMAGE_PNG).body(photo);
    }

    @PutMapping
    public ResponseEntity<JobSeekerProfile> updateProfile(
            Authentication authentication, @Valid @RequestBody JobSeekerProfile profile) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(profiles.updateProfile(authentication.getName(), profile));
    }
}
