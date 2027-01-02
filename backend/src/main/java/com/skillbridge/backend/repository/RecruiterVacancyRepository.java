package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.VacancyRequest;
import com.skillbridge.backend.dto.VacancyResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;

@Repository
public class RecruiterVacancyRepository {
    private final JdbcTemplate jdbc;

    public RecruiterVacancyRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<VacancyResponse> list(String recruiterId) {
        List<VacancyResponse> rows = jdbc.query("""
                SELECT v.JobID, v.Job_Title, v.Job_Category, v.Job_Description, v.Location,
                       v.Employment_Type, v.Salary_Min, v.Salary_Max, v.Qualification_Req,
                       v.Exp_Req_Type, v.Exp_Req, v.Career_Level, v.Min_Exp_Month,
                       v.Accepts_Intern_Exp, v.Min_Qualification_Level, v.Accepted_Fields,
                       v.Accepts_Equivalent, v.Accepts_Proj_Evidence, v.Closing_Date,
                       v.Vacancy_Status, v.AI_Assist_Low_Match, v.Result_Response_Days, v.No_Update_Outcome,
                       (SELECT COUNT(*) FROM JOB_APPLICATION a WHERE a.JOB_VACANCY_JobID = v.JobID) AS Application_Count
                FROM JOB_VACANCY v
                WHERE v.RECRUITER_UserID = ?
                ORDER BY v.Posted_At DESC, v.JobID DESC
                """, (rs, row) -> mapVacancy(rs, List.of()), recruiterId);
        return rows.stream().map(this::withSkills).toList();
    }

    public VacancyResponse find(String recruiterId, BigDecimal jobId) {
        List<VacancyResponse> rows = jdbc.query("""
                SELECT v.JobID, v.Job_Title, v.Job_Category, v.Job_Description, v.Location,
                       v.Employment_Type, v.Salary_Min, v.Salary_Max, v.Qualification_Req,
                       v.Exp_Req_Type, v.Exp_Req, v.Career_Level, v.Min_Exp_Month,
                       v.Accepts_Intern_Exp, v.Min_Qualification_Level, v.Accepted_Fields,
                       v.Accepts_Equivalent, v.Accepts_Proj_Evidence, v.Closing_Date,
                       v.Vacancy_Status, v.AI_Assist_Low_Match, v.Result_Response_Days, v.No_Update_Outcome,
                       (SELECT COUNT(*) FROM JOB_APPLICATION a WHERE a.JOB_VACANCY_JobID = v.JobID) AS Application_Count
                FROM JOB_VACANCY v
                WHERE v.RECRUITER_UserID = ? AND v.JobID = ?
                """, (rs, row) -> mapVacancy(rs, List.of()), recruiterId, jobId);
        return rows.isEmpty() ? null : withSkills(rows.get(0));
    }

    public BigDecimal insert(String recruiterId, VacancyRequest request, String status) {
        BigDecimal jobId = new BigDecimal(new java.math.BigInteger(120, new java.security.SecureRandom()));
        jdbc.update("""
                INSERT INTO JOB_VACANCY (
                    JobID, Job_Title, Job_Description, Job_Category, Location, Employment_Type,
                    Salary_Min, Salary_Max, Qualification_Req, Exp_Req_Type, Exp_Req,
                    Vacancy_Status, Career_Level, Min_Exp_Month, Accepts_Intern_Exp,
                    Min_Qualification_Level, Accepted_Fields, Accepts_Equivalent,
                    Accepts_Proj_Evidence, Posted_At, Closing_Date, RECRUITER_UserID,
                    AI_Assist_Low_Match, Result_Response_Days, No_Update_Outcome
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?)
                """, jobId, storage(request.title(), "Untitled draft"), text(request.description()),
                storage(request.category(), "Not specified"), storage(request.location(), "Not specified"),
                storage(request.employmentType(), "Not specified"), amount(request.salaryMin()),
                amount(request.salaryMax()), clean(request.qualificationRequirement()),
                experienceType(request.experienceType()), clean(request.experienceRequirement()), status,
                storage(request.careerLevel(), "Not specified"), experienceMonths(request),
                request.acceptsInternshipExperience() ? "Y" : "N", storage(request.minimumQualificationLevel(), "Not specified"),
                text(request.acceptedFields()), request.acceptsEquivalentQualification() ? "Y" : "N",
                request.acceptsProjectEvidence() ? "Y" : "N", closingDate(request.closingDate()), recruiterId,
                request.aiAssistLowMatch() ? "Y" : "N", request.resultResponseDays(), noUpdateOutcome(request.noUpdateOutcome()));
        saveSkills(jobId, request.skills());
        return jobId;
    }

    public void update(String recruiterId, BigDecimal jobId, VacancyRequest request, String status) {
        int updated = jdbc.update("""
                UPDATE JOB_VACANCY
                SET Job_Title = ?, Job_Description = ?, Job_Category = ?, Location = ?, Employment_Type = ?,
                    Salary_Min = ?, Salary_Max = ?, Qualification_Req = ?, Exp_Req_Type = ?, Exp_Req = ?,
                    Vacancy_Status = ?, Career_Level = ?, Min_Exp_Month = ?, Accepts_Intern_Exp = ?,
                    Min_Qualification_Level = ?, Accepted_Fields = ?, Accepts_Equivalent = ?,
                    Accepts_Proj_Evidence = ?, Closing_Date = ?, AI_Assist_Low_Match = ?,
                    Result_Response_Days = ?, No_Update_Outcome = ?
                WHERE JobID = ? AND RECRUITER_UserID = ? AND Vacancy_Status NOT IN ('UNDER_REVIEW', 'INACTIVE')
                """, storage(request.title(), "Untitled draft"), text(request.description()),
                storage(request.category(), "Not specified"), storage(request.location(), "Not specified"),
                storage(request.employmentType(), "Not specified"), amount(request.salaryMin()),
                amount(request.salaryMax()), clean(request.qualificationRequirement()),
                experienceType(request.experienceType()), clean(request.experienceRequirement()), status,
                storage(request.careerLevel(), "Not specified"), experienceMonths(request),
                request.acceptsInternshipExperience() ? "Y" : "N", storage(request.minimumQualificationLevel(), "Not specified"),
                text(request.acceptedFields()), request.acceptsEquivalentQualification() ? "Y" : "N",
                request.acceptsProjectEvidence() ? "Y" : "N", closingDate(request.closingDate()),
                request.aiAssistLowMatch() ? "Y" : "N", request.resultResponseDays(),
                noUpdateOutcome(request.noUpdateOutcome()), jobId, recruiterId);
        if (updated == 0) {
            throw new IllegalArgumentException("This vacancy is no longer available for editing.");
        }
        jdbc.update("DELETE FROM JOB_REQUIRED_SKILL WHERE JOB_VACANCY_JobID = ?", jobId);
        saveSkills(jobId, request.skills());
    }

    public boolean deleteWithoutApplications(String recruiterId, BigDecimal jobId) {
        if (jdbc.queryForList("""
                SELECT JobID FROM JOB_VACANCY WHERE JobID = ? AND RECRUITER_UserID = ? FOR UPDATE
                """, BigDecimal.class, jobId, recruiterId).isEmpty()) return false;

        // Keep the inputs for existing roadmaps while removing unused skill gap analyses.
        jdbc.update("""
                DELETE FROM SKILL_GAP_ANALYSIS WHERE JOB_VACANCY_JobID = ?
                  AND NOT EXISTS (
                    SELECT 1 FROM LEARNING_ROADMAP
                    WHERE SKILL_GAP_ANALYSIS_AnalysisID = SKILL_GAP_ANALYSIS.AnalysisID
                  )
                """, jobId);
        jdbc.update("""
                UPDATE SKILL_GAP_ANALYSIS SET Archived_Vacancy_ID = JOB_VACANCY_JobID
                WHERE JOB_VACANCY_JobID = ?
                """, jobId);
        return jdbc.update("""
                DELETE FROM JOB_VACANCY
                WHERE JobID = ? AND RECRUITER_UserID = ? AND Vacancy_Status NOT IN ('UNDER_REVIEW', 'INACTIVE')
                  AND NOT EXISTS (
                      SELECT 1 FROM VACANCY_REPORT
                      WHERE JOB_VACANCY_JobID = ?
                  )
                  AND NOT EXISTS (
                      SELECT 1 FROM JOB_APPLICATION
                      WHERE JOB_VACANCY_JobID = ?
                  )
                """, jobId, recruiterId, jobId, jobId) > 0;
    }

    public boolean isCompanyApproved(String recruiterId) {
        Integer count = jdbc.queryForObject("""
                SELECT COUNT(*) FROM COMPANY_VERIFICATION
                WHERE RECRUITER_UserID = ? AND Status = 'APPROVED'
                """, Integer.class, recruiterId);
        return count != null && count > 0;
    }

    private void saveSkills(BigDecimal jobId, List<VacancyRequest.RequiredSkill> skills) {
        for (VacancyRequest.RequiredSkill skill : skills == null ? List.<VacancyRequest.RequiredSkill>of() : skills) {
            String name = skill.name().strip();
            String skillId = jdbc.query("SELECT SkillID FROM SKILL WHERE LOWER(Skill_Name) = LOWER(?) LIMIT 1",
                    rs -> rs.next() ? rs.getString(1) : null, name);
            if (skillId == null) {
                skillId = "SK" + java.util.UUID.randomUUID().toString().replace("-", "")
                        .substring(0, 8).toUpperCase();
                jdbc.update("""
                        INSERT INTO SKILL (SkillID, Skill_Name, Skill_Category, Skill_Description)
                        VALUES (?, ?, 'Recruiter defined', 'Skill requirement added for a vacancy.')
                        """, skillId, name);
            }
            jdbc.update("""
                    INSERT INTO JOB_REQUIRED_SKILL (Required_Proficiency, Is_Mandatory, JOB_VACANCY_JobID, SKILL_SkillID)
                    VALUES (?, ?, ?, ?)
                    """, proficiency(skill.proficiency()), skill.mandatory() ? "Y" : "N", jobId, skillId);
        }
    }

    private List<VacancyRequest.RequiredSkill> loadSkills(BigDecimal jobId) {
        return jdbc.query("""
                SELECT s.Skill_Name, r.Required_Proficiency, r.Is_Mandatory
                FROM JOB_REQUIRED_SKILL r JOIN SKILL s ON s.SkillID = r.SKILL_SkillID
                WHERE r.JOB_VACANCY_JobID = ? ORDER BY s.Skill_Name
                """, (rs, row) -> new VacancyRequest.RequiredSkill(
                rs.getString("Skill_Name"), rs.getString("Required_Proficiency"),
                "Y".equals(rs.getString("Is_Mandatory"))), jobId);
    }

    private VacancyResponse withSkills(VacancyResponse vacancy) {
        return new VacancyResponse(vacancy.id(), vacancy.title(), vacancy.category(), vacancy.description(),
                vacancy.location(), vacancy.employmentType(), vacancy.salaryMin(), vacancy.salaryMax(),
                vacancy.qualificationRequirement(), vacancy.experienceType(), vacancy.experienceRequirement(),
                vacancy.careerLevel(), vacancy.minimumExperienceMonths(), vacancy.acceptsInternshipExperience(),
                vacancy.minimumQualificationLevel(), vacancy.acceptedFields(),
                vacancy.acceptsEquivalentQualification(), vacancy.acceptsProjectEvidence(), vacancy.closingDate(),
                vacancy.status(), vacancy.applicationCount(), loadSkills(new BigDecimal(vacancy.id())),
                vacancy.aiAssistLowMatch(), vacancy.resultResponseDays(), vacancy.noUpdateOutcome());
    }

    private static VacancyResponse mapVacancy(ResultSet rs, List<VacancyRequest.RequiredSkill> skills)
            throws SQLException {
        BigDecimal months = rs.getBigDecimal("Min_Exp_Month");
        return new VacancyResponse(rs.getBigDecimal("JobID").toPlainString(), rs.getString("Job_Title"),
                rs.getString("Job_Category"), rs.getString("Job_Description"), rs.getString("Location"),
                rs.getString("Employment_Type"), rs.getBigDecimal("Salary_Min"), rs.getBigDecimal("Salary_Max"),
                rs.getString("Qualification_Req"), rs.getString("Exp_Req_Type"), rs.getString("Exp_Req"),
                rs.getString("Career_Level"), months == null ? null : months.intValue(),
                "Y".equals(rs.getString("Accepts_Intern_Exp")), rs.getString("Min_Qualification_Level"),
                rs.getString("Accepted_Fields"), "Y".equals(rs.getString("Accepts_Equivalent")),
                "Y".equals(rs.getString("Accepts_Proj_Evidence")),
                rs.getTimestamp("Closing_Date").toLocalDateTime().toLocalDate(),
                rs.getString("Vacancy_Status"), rs.getInt("Application_Count"), skills,
                "Y".equals(rs.getString("AI_Assist_Low_Match")), rs.getObject("Result_Response_Days", Integer.class),
                rs.getString("No_Update_Outcome"));
    }

    private static java.sql.Timestamp closingDate(LocalDate date) {
        return java.sql.Timestamp.valueOf(date.atTime(23, 59, 59));
    }

    private static String experienceType(String type) {
        if (type == null || type.isBlank()) return "UNSPECIFIED";
        return switch (type.strip().toUpperCase()) {
            case "NONE", "NOT REQUIRED" -> "NONE";
            case "PREFERRED" -> "PREFERRED";
            case "REQUIRED" -> "REQUIRED";
            default -> "UNSPECIFIED";
        };
    }

    private static String noUpdateOutcome(String value) {
        return "NOT_SELECTED".equals(value) ? "NOT_SELECTED" : "STILL_IN_REVIEW";
    }

    private static Integer experienceMonths(VacancyRequest request) {
        String type = experienceType(request.experienceType());
        return "PREFERRED".equals(type) || "REQUIRED".equals(type)
                ? request.minimumExperienceMonths() : null;
    }

    private static String proficiency(String level) {
        if (level == null) return "BEGINNER";
        return switch (level.strip().toUpperCase()) {
            case "INTERMEDIATE" -> "INTERMEDIATE";
            case "ADVANCED" -> "ADVANCED";
            default -> "BEGINNER";
        };
    }

    private static BigDecimal amount(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private static String text(String value) {
        return value == null ? "" : value.strip();
    }

    private static String storage(String value, String fallback) {
        String cleaned = clean(value);
        return cleaned == null ? fallback : cleaned;
    }

    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
