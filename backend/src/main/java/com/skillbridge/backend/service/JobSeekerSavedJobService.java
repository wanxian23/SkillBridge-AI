package com.skillbridge.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Service
public class JobSeekerSavedJobService {
    private static final ZoneId MALAYSIA = ZoneId.of("Asia/Kuala_Lumpur");
    private static final String SAVED = """
            SELECT v.JobID, v.Job_Title, r.Company_Name, v.Location, v.Job_Category, v.Employment_Type, v.Exp_Req_Type,
                   v.Salary_Min, v.Salary_Max, v.Min_Qualification_Level,
                   CASE WHEN v.Vacancy_Status = 'UNDER_REVIEW' AND NOT EXISTS (
                       SELECT 1 FROM VACANCY_REPORT report
                       WHERE report.JOB_VACANCY_JobID = v.JobID AND report.JOB_SEEKER_UserID = s.JOB_SEEKER_UserID
                         AND report.Report_Round = v.Report_Round
                   ) THEN 'PUBLISHED' ELSE v.Vacancy_Status END AS Vacancy_Status,
                   v.Closing_Date, s.Saved_At
            FROM SAVED_JOB s JOIN JOB_VACANCY v ON v.JobID = s.JOB_VACANCY_JobID
            JOIN RECRUITER r ON r.UserID = v.RECRUITER_UserID
            WHERE s.JOB_SEEKER_UserID = ? AND v.Vacancy_Status <> 'INACTIVE'
            """;

    private final JdbcTemplate jdbc;

    public JobSeekerSavedJobService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record SavedJob(String id, String title, String company, String location, String category,
                           String employmentType, String experienceType, boolean open, Instant savedAt,
                           String vacancyStatus, BigDecimal salaryMin, BigDecimal salaryMax,
                           String minimumQualificationLevel) {}

    public List<SavedJob> list(String owner) {
        return jdbc.query(SAVED + " ORDER BY s.Saved_At DESC, v.JobID DESC", this::savedJob, owner);
    }

    @Transactional
    public SavedJob save(String owner, String id) {
        var jobId = numericId(id);
        jdbc.update("""
                INSERT INTO SAVED_JOB (JOB_SEEKER_UserID, JOB_VACANCY_JobID)
                SELECT ?, v.JobID FROM JOB_VACANCY v
                WHERE v.JobID = ? AND v.Vacancy_Status IN ('PUBLISHED', 'UNDER_REVIEW') AND v.Closing_Date >= ?
                ON DUPLICATE KEY UPDATE Saved_At = SAVED_JOB.Saved_At
                """, owner, jobId, LocalDate.now(MALAYSIA));
        return jdbc.query(SAVED + " AND v.JobID = ?", this::savedJob, owner, jobId).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "This vacancy is no longer available to save."));
    }

    public void remove(String owner, String id) {
        jdbc.update("DELETE FROM SAVED_JOB WHERE JOB_SEEKER_UserID = ? AND JOB_VACANCY_JobID = ?", owner, numericId(id));
    }

    private SavedJob savedJob(ResultSet row, int index) throws SQLException {
        String status = row.getString("Vacancy_Status");
        boolean open = ("PUBLISHED".equals(status) || "UNDER_REVIEW".equals(status))
                && !row.getTimestamp("Closing_Date").toLocalDateTime().toLocalDate().isBefore(LocalDate.now(MALAYSIA));
        return new SavedJob(row.getString("JobID"), row.getString("Job_Title"), row.getString("Company_Name"),
                row.getString("Location"), row.getString("Job_Category"), row.getString("Employment_Type"),
                row.getString("Exp_Req_Type"), open, row.getTimestamp("Saved_At").toInstant(), status,
                row.getBigDecimal("Salary_Min"), row.getBigDecimal("Salary_Max"), row.getString("Min_Qualification_Level"));
    }

    private static BigDecimal numericId(String id) {
        if (!id.matches("[0-9]{1,38}")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid vacancy ID.");
        return new BigDecimal(id);
    }
}
