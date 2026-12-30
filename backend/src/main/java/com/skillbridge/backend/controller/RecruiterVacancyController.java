package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.VacancyRequest;
import com.skillbridge.backend.dto.VacancyResponse;
import com.skillbridge.backend.dto.SkillResponse;
import com.skillbridge.backend.service.RecruiterVacancyService;
import com.skillbridge.backend.service.SkillService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/recruiters/vacancies")
public class RecruiterVacancyController {
    private final RecruiterVacancyService vacancies;
    private final SkillService skills;

    public RecruiterVacancyController(RecruiterVacancyService vacancies, SkillService skills) {
        this.vacancies = vacancies;
        this.skills = skills;
    }

    @GetMapping("/skills")
    public ResponseEntity<List<SkillResponse>> listSkills() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(skills.list(null, null));
    }

    @GetMapping
    public ResponseEntity<List<VacancyResponse>> list(Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.list(authentication.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<VacancyResponse> get(Authentication authentication, @PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.get(authentication.getName(), id));
    }

    @PostMapping
    public ResponseEntity<VacancyResponse> create(
            Authentication authentication, @Valid @RequestBody VacancyRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.create(authentication.getName(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<VacancyResponse> update(
            Authentication authentication, @PathVariable String id,
            @Valid @RequestBody VacancyRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(vacancies.update(authentication.getName(), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication authentication, @PathVariable String id) {
        vacancies.delete(authentication.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> vacancyError(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode()).cacheControl(CacheControl.noStore())
                .body(Map.of("message", exception.getReason()));
    }
}
