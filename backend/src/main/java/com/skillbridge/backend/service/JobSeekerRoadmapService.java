package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerRoadmap;
import com.skillbridge.backend.dto.JobSeekerRoadmap.Summary;
import com.skillbridge.backend.dto.JobSeekerVacancy.Skill;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.exception.ResourceNotFoundException;
import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import com.skillbridge.backend.repository.JobSeekerRoadmapRepository;
import com.skillbridge.backend.repository.JobSeekerRoadmapRepository.Candidate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class JobSeekerRoadmapService {
    private final JobSeekerVacancyService vacancies;
    private final JobSeekerProfileRepository profiles;
    private final JobSeekerRoadmapRepository roadmaps;
    private final NotificationService notifications;

    public JobSeekerRoadmapService(JobSeekerVacancyService vacancies, JobSeekerProfileRepository profiles,
                                  JobSeekerRoadmapRepository roadmaps, NotificationService notifications) {
        this.vacancies = vacancies;
        this.profiles = profiles;
        this.roadmaps = roadmaps;
        this.notifications = notifications;
    }

    public List<Summary> list(String userId) {
        return roadmaps.list(userId);
    }

    public JobSeekerRoadmap get(String userId, String id) {
        return roadmaps.get(userId, id);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public JobSeekerRoadmap generate(String userId, String vacancyId) {
        // Saving the analysis locks the seeker account for this transaction.
        var analysis = vacancies.saveAnalysis(vacancyId, userId);
        var gaps = prioritisedGaps(analysis.detail().match().skills());
        String id = roadmaps.latest(userId, analysis.detail().vacancy().id())
                .filter(saved -> saved.analysisId().equals(analysis.analysisId())
                        || gaps.equals(prioritisedGaps(vacancies.getAnalysis(userId, saved.analysisId()).skills())))
                .map(Summary::id)
                .orElseGet(() -> roadmaps.findOrCreate(userId, analysis.analysisId(), analysis.detail().vacancy().title()));
        return addAvailableActivities(userId, roadmaps.get(userId, id), gaps);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public JobSeekerRoadmap refresh(String userId, String id) {
        if (!profiles.lockAccount(userId)) throw new InvalidCredentialsException("Job Seeker account not found.");
        var roadmap = roadmaps.get(userId, id);
        if (roadmap.uncoveredSkills().isEmpty()) return roadmap;
        return addAvailableActivities(userId, roadmap, prioritisedGaps(vacancies.roadmapSkills(roadmap.roadmap().analysisId())));
    }

    private JobSeekerRoadmap addAvailableActivities(String userId, JobSeekerRoadmap roadmap, List<Skill> gaps) {
        String analysisId = roadmap.roadmap().analysisId();
        var candidates = roadmaps.candidates(analysisId).stream().collect(Collectors.groupingBy(Candidate::skillId));
        var missing = new ArrayList<Skill>();
        for (var gap : gaps) {
            if (!candidates.containsKey(gap.skillId())) missing.add(gap);
        }
        if (!missing.isEmpty()) {
            missing.sort(Comparator.comparing(Skill::skillId));
            missing.forEach(gap -> roadmaps.lockResourceDemand(gap.skillId()));
            // Recheck after locking so a concurrent resource addition can satisfy the gap.
            candidates = roadmaps.candidates(analysisId).stream().collect(Collectors.groupingBy(Candidate::skillId));
        }
        var requested = new ArrayList<String>();
        for (var gap : missing) {
            if (!candidates.containsKey(gap.skillId()) && roadmaps.setResourceDemand(gap.skillId(), true)) {
                requested.add(gap.name());
            }
        }
        if (!requested.isEmpty()) {
            notifications.notifyRole("A", "Learning resources needed",
                    "Saved roadmaps are waiting for active resources covering: " + String.join(", ", requested) + ".",
                    "/admin/learning");
        }
        var included = new HashSet<String>();
        var active = new HashSet<String>();
        int sequence = 0;
        for (var activity : roadmap.activities()) {
            included.add(activity.id());
            if (activity.active()) active.add(activity.id());
            sequence = Math.max(sequence, activity.sequence());
        }
        int previousSequence = sequence;
        for (Skill gap : gaps) {
            if (sequence >= 999) break;
            var options = candidates.getOrDefault(gap.skillId(), List.of());
            if (options.stream().anyMatch(option -> active.contains(option.resourceId()))) continue;
            int target = Math.min(level(gap.requiredProficiency()), level(gap.currentProficiency()) + 1);
            var priority = Comparator.<Candidate>comparingInt(option -> Math.abs(level(option.difficulty()) - target))
                    .thenComparingInt(option -> level(option.difficulty()))
                    .thenComparingLong(Candidate::duration).thenComparing(Candidate::resourceId);
            var recommendation = options.stream()
                    .filter(option -> !included.contains(option.resourceId()))
                    .min(priority);
            if (recommendation.isPresent()) {
                String resourceId = recommendation.get().resourceId();
                roadmaps.addActivity(roadmap.roadmap(), userId, resourceId, ++sequence);
                included.add(resourceId);
                active.add(resourceId);
            }
        }
        if (sequence == previousSequence) return roadmap;
        roadmaps.updateRoadmapStatus(roadmap.roadmap().id());
        return roadmaps.get(userId, roadmap.roadmap().id());
    }

    @Transactional
    public JobSeekerRoadmap updateProgress(String userId, String id, String resourceId, String status) {
        if (!profiles.lockAccount(userId)) throw new InvalidCredentialsException("Job Seeker account not found.");
        var roadmap = roadmaps.get(userId, id);
        var activity = roadmap.activities().stream().filter(item -> item.id().equals(resourceId))
                .findFirst().orElseThrow(() -> new ResourceNotFoundException("Learning activity not found."));
        if (Objects.equals(activity.status(), status)) return roadmap;
        String next = switch (activity.status()) {
            case "NOT_STARTED" -> "IN_PROGRESS";
            case "IN_PROGRESS" -> "COMPLETED";
            default -> null;
        };
        if (!activity.active() || next == null || !next.equals(status)) {
            throw new IllegalArgumentException("This learning activity cannot move to that status.");
        }
        roadmaps.updateActivity(id, resourceId, status);
        roadmaps.updateRoadmapStatus(roadmap.roadmap().id());
        return roadmaps.get(userId, roadmap.roadmap().id());
    }

    private static int level(String value) {
        if ("ADVANCED".equals(value)) return 3;
        if ("INTERMEDIATE".equals(value)) return 2;
        return "BEGINNER".equals(value) ? 1 : 0;
    }

    private static List<Skill> prioritisedGaps(List<Skill> skills) {
        return skills.stream().filter(skill -> !"MET".equals(skill.status()))
                .sorted(Comparator.comparing(Skill::mandatory).reversed()
                        .thenComparing(Skill::name).thenComparing(Skill::skillId))
                .toList();
    }
}
