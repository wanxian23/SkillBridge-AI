package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.JobSeekerVacancy;
import com.skillbridge.backend.dto.SavedSkillGapAnalysis;
import com.skillbridge.backend.service.GeminiVacancyAdviceService;
import com.skillbridge.backend.service.JobSeekerVacancyService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/job-seekers/vacancies")
public class JobSeekerVacancyController {
    private final JobSeekerVacancyService vacancies;
    private final GeminiVacancyAdviceService advice;

    public JobSeekerVacancyController(JobSeekerVacancyService vacancies, GeminiVacancyAdviceService advice) {
        this.vacancies = vacancies;
        this.advice = advice;
    }

    @GetMapping
    public ResponseEntity<List<JobSeekerVacancy.BrowseResult>> list(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.list(authentication.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<JobSeekerVacancy.Detail> detail(@PathVariable String id, Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.detail(id, authentication.getName()));
    }

    @PostMapping("/{id}/skill-gap-analysis")
    public ResponseEntity<JobSeekerVacancy.SavedAnalysis> saveAnalysis(
            @PathVariable String id, Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.saveAnalysis(id, authentication.getName()));
    }

    @GetMapping("/skill-gap-analyses")
    public ResponseEntity<List<SavedSkillGapAnalysis.Summary>> listAnalyses(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.listAnalyses(authentication.getName()));
    }

    @GetMapping("/skill-gap-analyses/{id}")
    public ResponseEntity<SavedSkillGapAnalysis> getAnalysis(@PathVariable String id, Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.getAvailableAnalysis(authentication.getName(), id));
    }

    @PostMapping("/{id}/ai-advice")
    public ResponseEntity<GeminiVacancyAdviceService.Advice> advice(
            @PathVariable String id, Authentication authentication) {
        var match = vacancies.detail(id, authentication.getName()).match();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(advice.generate(match));
    }
}
