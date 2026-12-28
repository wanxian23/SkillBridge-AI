package com.skillbridge.backend.controller;

import com.skillbridge.backend.dto.ResumeDraftRequest;
import com.skillbridge.backend.dto.ResumeDraftResponse;
import com.skillbridge.backend.dto.ResumePolishRequest;
import com.skillbridge.backend.dto.ResumeImportData;
import com.skillbridge.backend.service.ResumeDraftService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;

import java.util.List;

@RestController
@RequestMapping("/api/job-seekers/resume-drafts")
public class ResumeDraftController {
    private final ResumeDraftService drafts;

    public ResumeDraftController(ResumeDraftService drafts) {
        this.drafts = drafts;
    }

    @PostMapping("/generate")
    public ResponseEntity<ResumeDraftResponse> generate(@Valid @RequestBody ResumeDraftRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(drafts.generate(request));
    }

    @PostMapping("/polish")
    public ResponseEntity<List<ResumePolishRequest.Suggestion>> polish(@Valid @RequestBody ResumePolishRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(drafts.polish(request));
    }

    @PostMapping(value = "/import", consumes = "multipart/form-data")
    public ResponseEntity<ResumeImportData> importResume(@RequestParam("file") MultipartFile file) throws IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(drafts.importResume(file.getBytes(), file.getContentType()));
    }
}
