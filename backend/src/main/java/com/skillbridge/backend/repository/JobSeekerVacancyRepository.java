package com.skillbridge.backend.repository;

import com.skillbridge.backend.dto.JobSeekerVacancy;
import com.skillbridge.backend.dto.JobSeekerVacancy.Detail;
import com.skillbridge.backend.dto.JobSeekerVacancy.Skill;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class JobSeekerVacancyRepository {
    private static final String DETAILS = """
            SELECT v.JobID, v.Job_Title, r.Company_Name, v.Job_Category, v.Location, v.Employment_Type,
                   v.Career_Level, v.Salary_Min, v.Salary_Max, v.Closing_Date, v.Exp_Req_Type,
                   v.AI_Assist_Low_Match, v.Result_Response_Days, v.No_Update_Outcome,
                   v.Job_Description, v.Qualification_Req, v.Min_Qualification_Level, v.Accepted_Fields,
                   v.Accepts_Equivalent, v.Exp_Req, v.Min_Exp_Month, v.Accepts_Intern_Exp, v.Accepts_Proj_Evidence,
                   CASE WHEN v.Vacancy_Status = 'UNDER_REVIEW' AND NOT EXISTS (
                       SELECT 1 FROM VACANCY_REPORT report
                       WHERE report.JOB_VACANCY_JobID = v.JobID AND report.JOB_SEEKER_UserID = ?
                         AND report.Report_Round = v.Report_Round
                   ) THEN 'PUBLISHED' ELSE v.Vacancy_Status END AS Vacancy_Status
            """;
    private static final String VACANCIES = """
            FROM JOB_VACANCY v
            JOIN RECRUITER r ON r.UserID = v.RECRUITER_UserID
            """;
    static final String OPEN_CONDITION = "v.Vacancy_Status IN ('PUBLISHED', 'UNDER_REVIEW') AND v.Closing_Date >= ?";
    private static final String OPEN = " WHERE " + OPEN_CONDITION;
    private static final String SKILLS = """
            SELECT v.JobID, s.SkillID, s.Skill_Name, requirement.Required_Proficiency,
                   requirement.Is_Mandatory, p.Proficiency_Level
            """ + VACANCIES + """
            JOIN JOB_REQUIRED_SKILL requirement ON requirement.JOB_VACANCY_JobID = v.JobID
            JOIN SKILL s ON s.SkillID = requirement.SKILL_SkillID
            LEFT JOIN SEEKER_SKILL p ON p.SKILL_SkillID = s.SkillID AND p.JOB_SEEKER_UserID = ?
            """;
    private static final String SKILL_ORDER = " ORDER BY requirement.Is_Mandatory DESC, s.Skill_Name, s.SkillID";

    private final JdbcTemplate jdbc;

    public JobSeekerVacancyRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, List<Skill>> listSkills(String userId, LocalDate today) {
        Map<String, List<Skill>> skillsByVacancy = new HashMap<>();
        jdbc.query(SKILLS + OPEN + SKILL_ORDER, rs -> {
            skillsByVacancy.computeIfAbsent(rs.getBigDecimal("JobID").toPlainString(), key -> new ArrayList<>())
                    .add(skill(rs));
        }, userId, today.atStartOfDay());
        return skillsByVacancy;
    }

    public List<Detail> list(String owner, LocalDate today) {
        return jdbc.query(DETAILS + VACANCIES + OPEN + " ORDER BY v.Posted_At DESC, v.JobID DESC",
                (rs, row) -> detail(rs), owner, today.atStartOfDay());
    }

    public Optional<Detail> find(BigDecimal id, String owner, LocalDate today) {
        return jdbc.query(DETAILS + VACANCIES + OPEN + " AND v.JobID = ?",
                (rs, row) -> detail(rs), owner, today.atStartOfDay(), id).stream().findFirst();
    }

    public Optional<Detail> findApplied(BigDecimal id, String owner) {
        return jdbc.query(DETAILS + VACANCIES + """
                WHERE v.JobID = ? AND EXISTS (
                    SELECT 1 FROM JOB_APPLICATION a WHERE a.JOB_VACANCY_JobID = v.JobID AND a.JOB_SEEKER_UserID = ?
                )
                """, (rs, row) -> detail(rs), owner, id, owner).stream().findFirst();
    }

    public List<Skill> skills(BigDecimal id, String userId) {
        return jdbc.query(SKILLS + " WHERE v.JobID = ?" + SKILL_ORDER, (rs, row) -> skill(rs), userId, id);
    }

    private static Detail detail(ResultSet rs) throws SQLException {
        return new Detail(summary(rs),
                rs.getString("Job_Description"), rs.getString("Qualification_Req"),
                rs.getString("Min_Qualification_Level"), rs.getString("Accepted_Fields"),
                "Y".equals(rs.getString("Accepts_Equivalent")), rs.getString("Exp_Req_Type"),
                rs.getString("Exp_Req"), rs.getObject("Min_Exp_Month", Integer.class),
                "Y".equals(rs.getString("Accepts_Intern_Exp")), "Y".equals(rs.getString("Accepts_Proj_Evidence")),
                null, false, rs.getString("Vacancy_Status"));
    }

    private static Skill skill(ResultSet rs) throws SQLException {
        return new Skill(rs.getString("SkillID"), rs.getString("Skill_Name"),
                rs.getString("Required_Proficiency"), rs.getString("Proficiency_Level"),
                "Y".equals(rs.getString("Is_Mandatory")), null);
    }

    private static JobSeekerVacancy summary(ResultSet rs) throws SQLException {
        return new JobSeekerVacancy(rs.getBigDecimal("JobID").toPlainString(), rs.getString("Job_Title"),
                rs.getString("Company_Name"), rs.getString("Job_Category"), rs.getString("Location"),
                rs.getString("Employment_Type"), rs.getString("Career_Level"), rs.getBigDecimal("Salary_Min"),
                rs.getBigDecimal("Salary_Max"), rs.getTimestamp("Closing_Date").toLocalDateTime().toLocalDate(),
                rs.getString("Exp_Req_Type"), rs.getString("Min_Qualification_Level"),
                "Y".equals(rs.getString("AI_Assist_Low_Match")), rs.getObject("Result_Response_Days", Integer.class),
                rs.getString("No_Update_Outcome"));
    }
}
