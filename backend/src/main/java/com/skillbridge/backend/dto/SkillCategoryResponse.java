package com.skillbridge.backend.dto;

import java.util.List;

public record SkillCategoryResponse(
        String name,
        List<SkillResponse> skills) {
}
