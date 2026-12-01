package com.skillbridge.backend.dto;

public record SkillResponse(
        String skillId,
        String skillName,
        String skillCategory,
        String skillDescription) {
}
