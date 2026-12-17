package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.JobSeekerRoadmap;
import com.skillbridge.backend.dto.JobSeekerRoadmap.Activity;
import com.skillbridge.backend.dto.JobSeekerRoadmap.Summary;
import com.skillbridge.backend.exception.ResourceNotFoundException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
public class JobSeekerRoadmapRepository {
    private static final String ROADMAPS = """
            SELECT r.RoadmapID, r.Roadmap_Title, r.Roadmap_Status, r.Created_At,
                   a.AnalysisID, a.JOB_VACANCY_JobID, recruiter.Company_Name
            FROM LEARNING_ROADMAP r
            JOIN SKILL_GAP_ANALYSIS a ON a.AnalysisID = r.SKILL_GAP_ANALYSIS_AnalysisID
            JOIN JOB_VACANCY vacancy ON vacancy.JobID = a.JOB_VACANCY_JobID
            JOIN RECRUITER recruiter ON recruiter.UserID = vacancy.RECRUITER_UserID
            WHERE r.JOB_SEEKER_UserID = ?
            """;
    private final JdbcTemplate jdbc;

    public JobSeekerRoadmapRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Summary> list(String userId) {
        return jdbc.query(ROADMAPS + """
                  AND r.RoadmapID = (
                    SELECT latest.RoadmapID FROM LEARNING_ROADMAP latest
                    JOIN SKILL_GAP_ANALYSIS analysis ON analysis.AnalysisID = latest.SKILL_GAP_ANALYSIS_AnalysisID
                    WHERE latest.JOB_SEEKER_UserID = r.JOB_SEEKER_UserID
                      AND analysis.JOB_VACANCY_JobID = a.JOB_VACANCY_JobID
                    ORDER BY analysis.Analysis_Date DESC, latest.Created_At DESC, latest.RoadmapID DESC LIMIT 1
                  )
                ORDER BY COALESCE(r.Updated_At, r.Created_At) DESC, r.RoadmapID
                """,
                JobSeekerRoadmapRepository::summary, userId);
    }

    public Optional<Summary> latest(String userId, String vacancyId) {
        return jdbc.query(ROADMAPS + """
                  AND a.JOB_VACANCY_JobID = ?
                ORDER BY a.Analysis_Date DESC, r.Created_At DESC, r.RoadmapID DESC LIMIT 1
                """, JobSeekerRoadmapRepository::summary, userId, new java.math.BigDecimal(vacancyId))
                .stream().findFirst();
    }

    public String findOrCreate(String userId, String analysisId, String title) {
        var existing = jdbc.query(ROADMAPS + " AND r.SKILL_GAP_ANALYSIS_AnalysisID = ?",
                JobSeekerRoadmapRepository::summary, userId, analysisId);
        if (!existing.isEmpty()) return existing.get(0).id();

        String id = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        jdbc.update("""
                INSERT INTO LEARNING_ROADMAP
                    (RoadmapID, Roadmap_Title, Roadmap_Description, Roadmap_Status, Created_At,
                     JOB_SEEKER_UserID, SKILL_GAP_ANALYSIS_AnalysisID)
                VALUES (?, ?, 'Learning activities for the skill gaps in your vacancy analysis.',
                        'NOT_STARTED', CURRENT_TIMESTAMP, ?, ?)
                """, id, title, userId, analysisId);
        return id;
    }

    public JobSeekerRoadmap get(String userId, String id) {
        Summary roadmap = jdbc.query(ROADMAPS + " AND r.RoadmapID = ?",
                JobSeekerRoadmapRepository::summary, userId, id).stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Learning roadmap not found."));
        Map<String, List<String>> skills = new HashMap<>();
        jdbc.query("""
                SELECT item.LEARNING_RESOURCE_ResourceID AS ResourceID, skill.Skill_Name
                FROM ROADMAP_ITEM item
                JOIN LEARNING_ROADMAP roadmap ON roadmap.RoadmapID = item.LEARNING_ROADMAP_RoadmapID
                JOIN RESOURCE_SKILL tags ON tags.LEARNING_RESOURCE_ResourceID = item.LEARNING_RESOURCE_ResourceID
                JOIN SKILL_GAP_DETAIL gap ON gap.SKILL_SkillID = tags.SKILL_SkillID
                    AND gap.SKILL_GAP_ANALYSIS_AnalysisID = roadmap.SKILL_GAP_ANALYSIS_AnalysisID
                    AND gap.Gap_Status <> 'MATCHED'
                JOIN SKILL skill ON skill.SkillID = gap.SKILL_SkillID
                WHERE item.LEARNING_ROADMAP_RoadmapID = ? ORDER BY skill.Skill_Name
                """, rs -> {
            skills.computeIfAbsent(rs.getString("ResourceID"), key -> new ArrayList<>()).add(rs.getString("Skill_Name"));
        }, id);
        var activities = jdbc.query("""
                SELECT resource.*, item.Sequence_Order, item.Progress_Status, item.Started_At, item.Completed_At
                FROM ROADMAP_ITEM item
                JOIN LEARNING_RESOURCE resource ON resource.ResourceID = item.LEARNING_RESOURCE_ResourceID
                WHERE item.LEARNING_ROADMAP_RoadmapID = ? ORDER BY item.Sequence_Order
                """, (rs, row) -> new Activity(rs.getString("ResourceID"), rs.getString("Resource_Title"),
                rs.getString("Resource_Description"), rs.getString("Resource_URL"), rs.getString("Resource_Type"),
                rs.getString("Difficulty_Level"), rs.getLong("Estimate_Duration"), "ACTIVE".equals(rs.getString("Resource_Status")),
                rs.getInt("Sequence_Order"), rs.getString("Progress_Status"), rs.getObject("Started_At", LocalDateTime.class),
                rs.getObject("Completed_At", LocalDateTime.class), skills.getOrDefault(rs.getString("ResourceID"), List.of())), id);
        var uncovered = jdbc.queryForList("""
                SELECT skill.Skill_Name FROM LEARNING_ROADMAP roadmap
                JOIN SKILL_GAP_DETAIL gap ON gap.SKILL_GAP_ANALYSIS_AnalysisID = roadmap.SKILL_GAP_ANALYSIS_AnalysisID
                JOIN SKILL skill ON skill.SkillID = gap.SKILL_SkillID
                WHERE roadmap.RoadmapID = ? AND gap.Gap_Status <> 'MATCHED'
                  AND NOT EXISTS (
                    SELECT 1 FROM ROADMAP_ITEM item
                    JOIN LEARNING_RESOURCE resource ON resource.ResourceID = item.LEARNING_RESOURCE_ResourceID
                        AND resource.Resource_Status = 'ACTIVE'
                    JOIN RESOURCE_SKILL tags ON tags.LEARNING_RESOURCE_ResourceID = resource.ResourceID
                    WHERE item.LEARNING_ROADMAP_RoadmapID = roadmap.RoadmapID AND tags.SKILL_SkillID = gap.SKILL_SkillID
                  )
                ORDER BY skill.Skill_Name
                """, String.class, id);
        return new JobSeekerRoadmap(roadmap, activities, uncovered);
    }

    public List<Candidate> candidates(String analysisId) {
        return jdbc.query("""
                SELECT gap.SKILL_SkillID, resource.ResourceID, resource.Difficulty_Level, resource.Estimate_Duration
                FROM SKILL_GAP_DETAIL gap
                JOIN RESOURCE_SKILL tags ON tags.SKILL_SkillID = gap.SKILL_SkillID
                JOIN LEARNING_RESOURCE resource ON resource.ResourceID = tags.LEARNING_RESOURCE_ResourceID
                    AND resource.Resource_Status = 'ACTIVE'
                WHERE gap.SKILL_GAP_ANALYSIS_AnalysisID = ? AND gap.Gap_Status <> 'MATCHED'
                """, (rs, row) -> new Candidate(rs.getString("SKILL_SkillID"), rs.getString("ResourceID"),
                rs.getString("Difficulty_Level"), rs.getLong("Estimate_Duration")), analysisId);
    }

    public void addActivity(Summary roadmap, String userId, String resourceId, int sequence) {
        var prior = jdbc.query("""
                SELECT item.Progress_Status, item.Started_At, item.Completed_At
                FROM ROADMAP_ITEM item
                JOIN LEARNING_ROADMAP old ON old.RoadmapID = item.LEARNING_ROADMAP_RoadmapID
                JOIN SKILL_GAP_ANALYSIS analysis ON analysis.AnalysisID = old.SKILL_GAP_ANALYSIS_AnalysisID
                WHERE old.JOB_SEEKER_UserID = ? AND analysis.JOB_VACANCY_JobID = ?
                  AND item.LEARNING_RESOURCE_ResourceID = ? AND item.Progress_Status <> 'NOT_STARTED'
                ORDER BY (item.Progress_Status = 'COMPLETED') DESC,
                    COALESCE(item.Completed_At, item.Started_At) DESC LIMIT 1
                """, (rs, row) -> new Progress(rs.getString("Progress_Status"),
                rs.getObject("Started_At", LocalDateTime.class), rs.getObject("Completed_At", LocalDateTime.class)),
                userId, new java.math.BigDecimal(roadmap.vacancyId()), resourceId);
        Progress progress = prior.isEmpty() ? new Progress("NOT_STARTED", null, null) : prior.get(0);
        jdbc.update("""
                INSERT INTO ROADMAP_ITEM
                    (LEARNING_ROADMAP_RoadmapID, LEARNING_RESOURCE_ResourceID, Sequence_Order,
                     Progress_Status, Started_At, Completed_At)
                VALUES (?, ?, ?, ?, ?, ?)
                """, roadmap.id(), resourceId, sequence, progress.status(), progress.started(), progress.completed());
    }

    public void updateActivity(String id, String resourceId, String status) {
        jdbc.update("""
                UPDATE ROADMAP_ITEM
                SET Progress_Status = ?, Started_At = COALESCE(Started_At, CURRENT_TIMESTAMP),
                    Completed_At = CASE WHEN ? = 'COMPLETED' THEN COALESCE(Completed_At, CURRENT_TIMESTAMP) ELSE NULL END
                WHERE LEARNING_ROADMAP_RoadmapID = ? AND LEARNING_RESOURCE_ResourceID = ?
                """, status, status, id, resourceId);
    }

    public void updateRoadmapStatus(String id) {
        jdbc.update("""
                UPDATE LEARNING_ROADMAP r
                JOIN (SELECT COUNT(*) AS total, SUM(Progress_Status = 'COMPLETED') AS completed,
                             SUM(Progress_Status <> 'NOT_STARTED') AS started
                      FROM ROADMAP_ITEM item JOIN LEARNING_RESOURCE resource
                          ON resource.ResourceID = item.LEARNING_RESOURCE_ResourceID
                      WHERE item.LEARNING_ROADMAP_RoadmapID = ?
                        AND (resource.Resource_Status = 'ACTIVE' OR item.Progress_Status = 'COMPLETED')) progress
                SET r.Roadmap_Status = CASE
                      WHEN progress.total > 0 AND progress.completed = progress.total THEN 'COMPLETED'
                      WHEN progress.started > 0 THEN 'IN_PROGRESS' ELSE 'NOT_STARTED' END,
                    r.Updated_At = CURRENT_TIMESTAMP
                WHERE r.RoadmapID = ?
                """, id, id);
    }

    private static Summary summary(ResultSet rs, int row) throws SQLException {
        return new Summary(rs.getString("RoadmapID"), rs.getBigDecimal("JOB_VACANCY_JobID").toPlainString(),
                rs.getString("Roadmap_Title"), rs.getString("Company_Name"), rs.getString("Roadmap_Status"),
                rs.getObject("Created_At", LocalDateTime.class), rs.getString("AnalysisID"));
    }

    public record Candidate(String skillId, String resourceId, String difficulty, long duration) {}
    private record Progress(String status, LocalDateTime started, LocalDateTime completed) {}
}
