package com.skillbridge.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record JobSeekerRoadmap(Summary roadmap, List<Activity> activities, List<String> uncoveredSkills) {
    public record Summary(String id, String vacancyId, String title, String company, String status,
                          LocalDateTime createdAt, String analysisId) {}
    public record Activity(String id, String title, String description, String url, String type,
                           String difficulty, long durationMinutes, boolean active, int sequence,
                           String status, LocalDateTime startedAt, LocalDateTime completedAt,
                           List<String> skills, List<String> skillIds) {}
    public record Progress(String status) {}
}
