package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerRoadmap;
import com.skillbridge.backend.dto.JobSeekerVacancy;
import com.skillbridge.backend.dto.LearningResourceRequest;
import com.skillbridge.backend.entity.Skill;
import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import com.skillbridge.backend.repository.JobSeekerRoadmapRepository;
import com.skillbridge.backend.repository.JobSeekerRoadmapRepository.WaitingRoadmap;
import com.skillbridge.backend.repository.LearningResourceRepository;
import com.skillbridge.backend.repository.SkillRepository;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

class RoadmapResourceNotificationTest {
    @Test
    void repeatedlyOpeningAnUncoveredRoadmapAlertsAdminsOnce() {
        var vacancies = mock(JobSeekerVacancyService.class);
        var profiles = mock(JobSeekerProfileRepository.class);
        var roadmaps = mock(JobSeekerRoadmapRepository.class);
        var notifications = mock(NotificationService.class);
        var service = new JobSeekerRoadmapService(vacancies, profiles, roadmaps, notifications);
        var summary = new JobSeekerRoadmap.Summary("plan", null, "QA Analyst", null, "NOT_STARTED", null, "analysis");
        var gap = new JobSeekerVacancy.Skill("sql", "SQL", "BEGINNER", null, true, "UNKNOWN");
        when(profiles.lockAccount("seeker")).thenReturn(true);
        when(roadmaps.get("seeker", "plan")).thenReturn(new JobSeekerRoadmap(summary, List.of(), List.of("SQL")));
        when(vacancies.roadmapSkills("analysis")).thenReturn(List.of(gap));
        when(roadmaps.setResourceDemand("sql", true)).thenReturn(true, false);

        service.refresh("seeker", "plan");
        service.refresh("seeker", "plan");

        verify(notifications).notifyRole("A", "Learning resources needed",
                "Saved roadmaps are waiting for active resources covering: SQL.", "/admin/learning");
        verifyNoMoreInteractions(notifications);
    }

    @Test
    void addingTheFirstResourceForTwoSkillsSendsOneNotificationToTheSameSeeker() {
        var resources = mock(LearningResourceRepository.class);
        var skills = mock(SkillRepository.class);
        var roadmaps = mock(JobSeekerRoadmapRepository.class);
        var notifications = mock(NotificationService.class);
        var service = new LearningResourceService(resources, skills, mock(SkillService.class), roadmaps, notifications);
        var sql = new Skill();
        sql.setSkillId("sql");
        sql.setSkillName("SQL");
        var reporting = new Skill();
        reporting.setSkillId("reporting");
        reporting.setSkillName("Reporting");
        when(skills.findAllById(Set.of("sql", "reporting"))).thenReturn(List.of(sql, reporting));
        when(resources.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
        when(roadmaps.waitingForResource(eq("sql"), any())).thenReturn(List.of(new WaitingRoadmap("seeker", "plan")));
        when(roadmaps.waitingForResource(eq("reporting"), any())).thenReturn(List.of(new WaitingRoadmap("seeker", "plan")));

        service.create(new LearningResourceRequest("SQL Reporting", null, "https://example.test/sql", "COURSE",
                "BEGINNER", 30, "ACTIVE", List.of("sql", "reporting"), List.of()));

        verify(notifications).notifyUser("seeker", "A learning resource is ready",
                "“SQL Reporting” is now available for a skill in your roadmap.", "/jobseeker/learning-roadmap/plan");
        verifyNoMoreInteractions(notifications);
    }
}
