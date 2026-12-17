package com.skillbridge.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResumeDraftRequest(
        @NotBlank @Size(max = 200) String targetRole,
        @Size(max = 2000) String skills,
        @Size(max = 3000) String experienceFacts,
        @Size(max = 2000) String projectFacts) {}
