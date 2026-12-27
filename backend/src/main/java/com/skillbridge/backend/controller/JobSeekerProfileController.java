package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.JobSeekerProfile;
import com.skillbridge.backend.dto.ResumeImportData;
import com.skillbridge.backend.dto.SkillResponse;
import com.skillbridge.backend.service.JobSeekerProfileService;
import com.skillbridge.backend.service.SkillService;
import com.skillbridge.backend.service.ResumeImportProfileService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/job-seekers/profile")
public class JobSeekerProfileController {
    private final JobSeekerProfileService profiles;
    private final SkillService skills;
    private final ResumeImportProfileService resumeImports;

    public JobSeekerProfileController(JobSeekerProfileService profiles, SkillService skills,
                                     ResumeImportProfileService resumeImports) {
        this.profiles = profiles;
        this.skills = skills;
        this.resumeImports = resumeImports;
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

    public record ImportApproval(ResumeImportData data, List<String> fields) {}

    @PostMapping("/resume-import/preview")
    public ResponseEntity<Map<String, Object>> previewResumeImport(Authentication authentication,
                                                                  @RequestBody ResumeImportData data) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(resumeImports.preview(authentication.getName(), data));
    }

    @PostMapping("/resume-import/apply")
    public ResponseEntity<Map<String, Object>> applyResumeImport(Authentication authentication,
                                                               @RequestBody ImportApproval approval) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(resumeImports.apply(authentication.getName(), approval.data(), approval.fields()));
    }
}
