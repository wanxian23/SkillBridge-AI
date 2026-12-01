package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.SkillCategoryResponse;
import com.skillbridge.backend.dto.SkillRequest;
import com.skillbridge.backend.dto.SkillResponse;
import com.skillbridge.backend.service.SkillService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

// Access is limited to role A by SecurityConfig (/api/admin/**).
@RestController
@RequestMapping("/api/admin/skills")
public class AdminSkillController {

    private final SkillService service;

    public AdminSkillController(SkillService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<SkillResponse>> list(
            @RequestParam(required = false) String category,
            @RequestParam(name = "q", required = false) String keyword) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.list(category, keyword));
    }

    @GetMapping("/categories")
    public ResponseEntity<List<SkillCategoryResponse>> listCategories() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.listCategories());
    }

    @PostMapping
    public ResponseEntity<SkillResponse> create(@RequestBody SkillRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.create(request));
    }

    @PutMapping("/{skillId}")
    public ResponseEntity<SkillResponse> update(
            @PathVariable String skillId,
            @RequestBody SkillRequest request) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.update(skillId, request));
    }

    @DeleteMapping("/{skillId}")
    public ResponseEntity<Void> delete(@PathVariable String skillId) {
        service.delete(skillId);
        return ResponseEntity.noContent().build();
    }
}
