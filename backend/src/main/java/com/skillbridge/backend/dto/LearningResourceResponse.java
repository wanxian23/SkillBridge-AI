package com.skillbridge.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record LearningResourceResponse(
        String resourceId,
        String title,
        String description,
        String url,
        String type,
        String difficultyLevel,
        int estimateDuration,
        String status,
        List<SkillResponse> skills,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
