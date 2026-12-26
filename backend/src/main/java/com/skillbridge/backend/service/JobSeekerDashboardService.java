package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerProfile;
import com.skillbridge.backend.dto.JobSeekerRoadmap;
import com.skillbridge.backend.dto.JobSeekerVacancy.BrowseResult;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class JobSeekerDashboardService {
    private final JobSeekerVacancyService vacancies;
    private final JobSeekerApplicationService applications;
    private final JobSeekerRoadmapService roadmaps;
    private final JobSeekerProfileService profiles;

    public JobSeekerDashboardService(JobSeekerVacancyService vacancies, JobSeekerApplicationService applications,
                                     JobSeekerRoadmapService roadmaps, JobSeekerProfileService profiles) {
        this.vacancies = vacancies;
        this.applications = applications;
        this.roadmaps = roadmaps;
        this.profiles = profiles;
    }

    public Dashboard get(String owner) {
        var appliedIds = applications.list(owner).stream()
                .map(JobSeekerApplicationService.Application::jobId).collect(Collectors.toSet());
        var recommendation = vacancies.list(owner).stream()
                .filter(job -> !appliedIds.contains(job.vacancy().id())).findFirst().orElse(null);
        var skillGaps = vacancies.listAnalyses(owner).stream().findFirst().map(summary -> {
            var analysis = vacancies.getAnalysis(owner, summary.id());
            long priorityCount = analysis.skills().stream()
                    .filter(skill -> skill.mandatory() && !"MET".equals(skill.status())).count();
            return new SkillGaps(summary.id(), summary.title(), priorityCount);
        }).orElse(null);
        return new Dashboard(recommendation, skillGaps, learningProgress(owner), profileProgress(profiles.getProfile(owner)));
    }

    private LearningProgress learningProgress(String owner) {
        var saved = roadmaps.list(owner);
        if (saved.isEmpty()) return null;

        var selected = saved.stream().filter(item -> "IN_PROGRESS".equals(item.status())).findFirst()
                .or(() -> saved.stream().filter(item -> "NOT_STARTED".equals(item.status())).findFirst())
                .orElse(saved.get(0));
        var roadmap = roadmaps.get(owner, selected.id());
        var activities = roadmap.activities().stream()
                .filter(item -> item.active() || "COMPLETED".equals(item.status())).toList();
        long completed = activities.stream().filter(item -> "COMPLETED".equals(item.status())).count();
        var next = activities.stream().filter(item -> item.active() && "IN_PROGRESS".equals(item.status())).findFirst()
                .or(() -> activities.stream().filter(item -> item.active() && "NOT_STARTED".equals(item.status())).findFirst())
                .map(JobSeekerDashboardService::preview).orElse(null);
        return new LearningProgress(selected.id(), selected.title(), selected.status(), completed, activities.size(), next);
    }

    private static ActivityPreview preview(JobSeekerRoadmap.Activity item) {
        return new ActivityPreview(item.title(), item.type(), item.difficulty(), item.durationMinutes());
    }

    private static ProfileProgress profileProgress(JobSeekerProfile profile) {
        var preferences = profile.additionalProfile();
        var sections = List.of(
                new ProfileSection("Personal information", hasText(profile.name()) && hasText(profile.location())),
                new ProfileSection("Career direction", hasText(profile.interest()) || hasText(profile.summary())),
                new ProfileSection("Job preferences", preferences != null && (
                        hasText(preferences.preferredLocation()) || hasText(preferences.preferredWorkMode())
                                || hasText(preferences.preferredEmploymentType()))),
                new ProfileSection("Education", !profile.education().isEmpty()),
                new ProfileSection("Skills", profile.selectedSkills() != null && !profile.selectedSkills().isEmpty()));
        long completed = sections.stream().filter(ProfileSection::complete).count();
        String next = sections.stream().filter(section -> !section.complete())
                .map(ProfileSection::name).findFirst().orElse(null);
        return new ProfileProgress(completed, sections.size(), next);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    public record Dashboard(BrowseResult recommendation, SkillGaps skillGaps, LearningProgress learning,
                            ProfileProgress profile) {}
    public record SkillGaps(String id, String title, long priorityCount) {}
    public record LearningProgress(String id, String title, String status, long completed, int total,
                                   ActivityPreview nextActivity) {}
    public record ActivityPreview(String title, String type, String difficulty, long durationMinutes) {}
    public record ProfileProgress(long completed, int total, String nextSection) {}
    private record ProfileSection(String name, boolean complete) {}
}
