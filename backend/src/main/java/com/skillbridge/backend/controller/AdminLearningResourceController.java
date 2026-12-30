package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.LearningResourceRequest;
import com.skillbridge.backend.dto.LearningResourceDemand;
import com.skillbridge.backend.dto.LearningResourceResponse;
import com.skillbridge.backend.service.LearningResourceService;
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
@RequestMapping("/api/admin/learning-resources")
public class AdminLearningResourceController {

    private final LearningResourceService service;

    public AdminLearningResourceController(LearningResourceService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<LearningResourceResponse>> list(
            @RequestParam(required = false) String status,
            @RequestParam(name = "q", required = false) String keyword) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.list(status, keyword));
    }

    @GetMapping("/demand")
    public ResponseEntity<List<LearningResourceDemand>> demand() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.missingResources());
    }

    @GetMapping("/{resourceId}")
    public ResponseEntity<LearningResourceResponse> get(@PathVariable String resourceId) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.get(resourceId));
    }

    @PostMapping
    public ResponseEntity<LearningResourceResponse> create(
            @RequestBody LearningResourceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.create(request));
    }

    @PutMapping("/{resourceId}")
    public ResponseEntity<LearningResourceResponse> update(
            @PathVariable String resourceId,
            @RequestBody LearningResourceRequest request) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.update(resourceId, request));
    }

    @DeleteMapping("/{resourceId}")
    public ResponseEntity<Void> delete(@PathVariable String resourceId) {
        service.delete(resourceId);
        return ResponseEntity.noContent().build();
    }

}
