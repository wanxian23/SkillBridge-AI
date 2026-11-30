package com.skillbridge.backend.dto;

public record SkillRequest(
        String skillName,
        String skillCategory,
        String skillDescription) {
}
