package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.JobSeekerDashboardService;
import com.skillbridge.backend.service.JobSeekerDashboardService.Dashboard;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class JobSeekerDashboardController {
    private final JobSeekerDashboardService dashboard;

    public JobSeekerDashboardController(JobSeekerDashboardService dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping("/api/job-seekers/dashboard")
    public ResponseEntity<Dashboard> get(Authentication seeker) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(dashboard.get(seeker.getName()));
    }
}
