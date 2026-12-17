package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.JobSeekerVacancy.Category;
import com.skillbridge.backend.dto.JobSeekerVacancy.EducationEvidence;
import com.skillbridge.backend.dto.JobSeekerVacancy.Match;
import com.skillbridge.backend.dto.JobSeekerVacancy.RequirementCheck;
import com.skillbridge.backend.dto.JobSeekerVacancy.Skill;
import com.skillbridge.backend.dto.SavedSkillGapAnalysis;
import com.skillbridge.backend.dto.SavedSkillGapAnalysis.Breakdown;
import com.skillbridge.backend.dto.SavedSkillGapAnalysis.Summary;
import com.skillbridge.backend.exception.ResourceNotFoundException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.core.type.TypeReference;

@Repository
public class SkillGapAnalysisRepository {
    private static final String SUMMARIES = """
            SELECT a.AnalysisID, a.JOB_VACANCY_JobID, UNIX_TIMESTAMP(a.Analysis_Date) AS Analysed_At,
                   a.Compatibility_Score, a.Possible_Upper_Bound, a.Score_Status,
                   a.Total_Required_Skills, a.Total_Matched_Skills, v.Job_Title, r.Company_Name
            FROM SKILL_GAP_ANALYSIS a
            JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
            JOIN RECRUITER r ON r.UserID = v.RECRUITER_UserID
            WHERE a.JOB_SEEKER_UserID = ?
            """;
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final JdbcTemplate jdbc;

    public SkillGapAnalysisRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Summary> list(String userId) {
        return jdbc.query(SUMMARIES + """
                  AND a.AnalysisID = (
                      SELECT latest.AnalysisID FROM SKILL_GAP_ANALYSIS latest
                      WHERE latest.JOB_SEEKER_UserID = a.JOB_SEEKER_UserID
                        AND latest.JOB_VACANCY_JobID = a.JOB_VACANCY_JobID
                      ORDER BY latest.Analysis_Date DESC, latest.AnalysisID DESC LIMIT 1
                  )
                ORDER BY a.Analysis_Date DESC, a.AnalysisID DESC
                """,
                SkillGapAnalysisRepository::summary, userId);
    }

    public SavedSkillGapAnalysis get(String userId, String analysisId) {
        Summary analysis = jdbc.query(SUMMARIES + " AND a.AnalysisID = ?",
                SkillGapAnalysisRepository::summary, userId, analysisId).stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Skill gap analysis not found."));
        List<Breakdown> categories = jdbc.query("""
                SELECT Scoring_Category, Earned_Points, Applicable_Weight, Status
                FROM SCORE_BREAKDOWN WHERE SKILL_GAP_ANALYSIS_AnalysisID = ?
                ORDER BY FIELD(Scoring_Category, 'SKILLS', 'EDUCATION', 'EXPERIENCE')
                """, (rs, row) -> new Breakdown(rs.getString("Scoring_Category"), rs.getBigDecimal("Earned_Points"),
                rs.getBigDecimal("Applicable_Weight"), rs.getString("Status")), analysisId);
        String skillEvidence = jdbc.query("""
                SELECT Candidate_Evidence_JSON FROM SCORE_BREAKDOWN
                WHERE SKILL_GAP_ANALYSIS_AnalysisID = ? AND Scoring_Category = 'SKILLS'
                """, rs -> rs.next() ? rs.getString(1) : null, analysisId);
        List<Skill> skills = skillEvidence != null && JSON.readTree(skillEvidence).isArray()
                ? JSON.readValue(skillEvidence, new TypeReference<List<Skill>>() {})
                : jdbc.query("""
                        SELECT s.SkillID, s.Skill_Name, d.Required_Proficiency, d.Current_Proficiency, d.Gap_Status
                        FROM SKILL_GAP_DETAIL d JOIN SKILL s ON s.SkillID = d.SKILL_SkillID
                        WHERE d.SKILL_GAP_ANALYSIS_AnalysisID = ? ORDER BY s.Skill_Name
                        """, (rs, row) -> new Skill(rs.getString("SkillID"), rs.getString("Skill_Name"),
                        rs.getString("Required_Proficiency"), rs.getString("Current_Proficiency"), false,
                        switch (rs.getString("Gap_Status")) {
                            case "MATCHED" -> "MET";
                            case "MISSING" -> "BELOW_REQUIRED";
                            default -> "UNKNOWN";
                        }), analysisId);
        return new SavedSkillGapAnalysis(analysis, skills, categories);
    }

    private static Summary summary(ResultSet rs, int row) throws SQLException {
        return new Summary(rs.getString("AnalysisID"), rs.getBigDecimal("JOB_VACANCY_JobID").toPlainString(),
                rs.getString("Job_Title"), rs.getString("Company_Name"), Instant.ofEpochSecond(rs.getLong("Analysed_At")),
                rs.getBigDecimal("Compatibility_Score"), rs.getBigDecimal("Possible_Upper_Bound"),
                rs.getString("Score_Status"), rs.getInt("Total_Required_Skills"), rs.getInt("Total_Matched_Skills"));
    }

    public Optional<String> findSnapshot(String userId, BigDecimal vacancyId, int version, String snapshot) {
        return jdbc.query("""
                SELECT AnalysisID FROM (
                    SELECT AnalysisID, Scoring_Version, Input_Snapshot_JSON
                    FROM SKILL_GAP_ANALYSIS
                    WHERE JOB_SEEKER_UserID = ? AND JOB_VACANCY_JobID = ?
                    ORDER BY Analysis_Date DESC, AnalysisID DESC LIMIT 1
                ) latest
                WHERE Scoring_Version = ? AND Input_Snapshot_JSON = ?
                """, (rs, row) -> rs.getString("AnalysisID"), userId, vacancyId, version, snapshot)
                .stream().findFirst();
    }

    public void ensureSeekerProfile(String userId) {
        jdbc.update("""
                INSERT INTO JOB_SEEKER
                    (UserID, Location, Career_Summary, Career_Interest, Education_Level, Profile_Visibility, Nationality)
                VALUES (?, '', '', '', '', 'N', '') ON DUPLICATE KEY UPDATE UserID = UserID
                """, userId);
    }

    public String insert(String userId, BigDecimal vacancyId, String snapshot, Match match) {
        String id = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        long matched = match.skills().stream().filter(skill -> "MET".equals(skill.status())).count();
        long missing = match.skills().stream().filter(skill -> "BELOW_REQUIRED".equals(skill.status())).count();
        jdbc.update("""
                INSERT INTO SKILL_GAP_ANALYSIS
                    (AnalysisID, Analysis_Date, Total_Required_Skills, Total_Matched_Skills, Total_Missing_Skills,
                     Compatibility_Score, Possible_Upper_Bound, Matched_At, Scoring_Version,
                     JOB_SEEKER_UserID, JOB_VACANCY_JobID, Input_Snapshot_JSON, Score_Status)
                VALUES (?, CURRENT_TIMESTAMP(6), ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?)
                """, id, match.skills().size(), matched, missing, match.score(), match.possibleUpperBound(),
                match.scoringVersion(), userId, vacancyId, snapshot, match.status());

        var skills = match.skills().stream().map(skill -> new Object[]{
                id, skill.skillId(), skill.requiredProficiency(), skill.currentProficiency(),
                switch (skill.status()) {
                    case "MET" -> "MATCHED";
                    case "BELOW_REQUIRED" -> "MISSING";
                    default -> "UNKNOWN";
                }}).toList();
        if (!skills.isEmpty()) {
            jdbc.batchUpdate("""
                    INSERT INTO SKILL_GAP_DETAIL
                        (SKILL_GAP_ANALYSIS_AnalysisID, SKILL_SkillID, Required_Proficiency, Current_Proficiency, Gap_Status)
                    VALUES (?, ?, ?, ?, ?)
                    """, skills);
        }
        jdbc.batchUpdate("""
                INSERT INTO SCORE_BREAKDOWN
                    (SKILL_GAP_ANALYSIS_AnalysisID, Scoring_Category, Applicable_Weight, Earned_Points,
                     Possible_Points, Status, Required_Value_JSON, Candidate_Evidence_JSON, Explanation)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, match.categories().stream().map(category -> new Object[]{
                id, category.name(), category.weight(),
                "NOT_APPLICABLE".equals(category.status()) ? null : category.earnedPoints(),
                category.possiblePoints(), switch (category.status()) {
                    case "COMPLETE" -> "EVALUATED";
                    case "PROVISIONAL" -> "UNKNOWN";
                    default -> "NOT_APPLICABLE";
                }, requirementJson(category, match), evidenceJson(category, match), category.explanation()
        }).toList());
        return id;
    }

    private static String requirementJson(Category category, Match match) {
        if ("SKILLS".equals(category.name())) {
            return JSON.writeValueAsString(match.skills().stream().map(skill -> Map.of(
                    "skillId", skill.skillId(), "level", skill.requiredProficiency(),
                    "mandatory", skill.mandatory())).toList());
        }
        return JSON.writeValueAsString(category.checks().stream().map(check ->
                Map.of("requirement", check.label(), "value", check.required())).toList());
    }

    private static String evidenceJson(Category category, Match match) {
        if ("SKILLS".equals(category.name())) return JSON.writeValueAsString(match.skills());
        return JSON.writeValueAsString(new CategoryEvidence(category.checks(), category.educationEvidence()));
    }

    private record CategoryEvidence(List<RequirementCheck> checks, EducationEvidence education) {}
}
