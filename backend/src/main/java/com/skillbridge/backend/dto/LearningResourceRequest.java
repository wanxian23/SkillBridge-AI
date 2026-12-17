package com.skillbridge.backend.dto;

import java.util.List;

public record LearningResourceRequest(
        String title,
        String description,
        String url,
        String type,
        String difficultyLevel,
        Integer estimateDuration,
        String status,
        List<String> skillIds,
        List<String> newSkillNames) {
}
