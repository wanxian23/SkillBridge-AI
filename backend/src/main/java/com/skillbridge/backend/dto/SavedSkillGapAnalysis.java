package com.skillbridge.backend.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record SavedSkillGapAnalysis(Summary analysis, List<JobSeekerVacancy.Skill> skills, List<Breakdown> categories) {
    public record Summary(String id, String vacancyId, String title, String company, Instant analysedAt,
                          BigDecimal score, BigDecimal possibleUpperBound, String status,
                          int totalSkills, int matchedSkills) {}

    public record Breakdown(String category, BigDecimal earnedPoints, BigDecimal weight, String status) {}
}
