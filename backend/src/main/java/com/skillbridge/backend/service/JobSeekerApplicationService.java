package com.skillbridge.backend.service;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.type.TypeReference;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

@Service
public class JobSeekerApplicationService {
    private static final ZoneId MALAYSIA = ZoneId.of("Asia/Kuala_Lumpur");
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String APPLICATIONS = """
            SELECT a.ApplicationID, a.Application_Status, a.Applied_At, a.Updated_At, v.JobID, v.Job_Title, v.Location,
                   v.Job_Category, v.Employment_Type, v.Exp_Req_Type, v.Salary_Min, v.Salary_Max, v.Min_Qualification_Level,
                   v.AI_Assist_Low_Match, v.Result_Response_Days, v.No_Update_Outcome,
                   a.Decision_Message,
                   CASE WHEN v.Vacancy_Status = 'UNDER_REVIEW' AND NOT EXISTS (
                       SELECT 1 FROM VACANCY_REPORT report
                       WHERE report.JOB_VACANCY_JobID = v.JobID AND report.JOB_SEEKER_UserID = a.JOB_SEEKER_UserID
                         AND report.Report_Round = v.Report_Round
                   ) THEN 'PUBLISHED' ELSE v.Vacancy_Status END AS Vacancy_Status,
                   a.Expect_Salary_Min, a.Expect_Salary_Max, a.Salary_Currency, a.Salary_Period,
                   r.Company_Name, r.Job_Position, contact.FullName, contact.Email, contact.Phone,
                   COALESCE(JSON_UNQUOTE(JSON_EXTRACT(a.Resume_Snapshot, '$.title')), resume.Resume_Title) AS ResumeTitle,
                   a.Resume_PDF IS NOT NULL AS HasResumePdf
            FROM JOB_APPLICATION a
            JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
            JOIN RECRUITER r ON r.UserID = v.RECRUITER_UserID
            JOIN `USER` contact ON contact.UserID = r.UserID
            LEFT JOIN RESUME resume ON resume.ResumeID = a.RESUME_ResumeID
            WHERE a.JOB_SEEKER_UserID = ?
            """;

    private final JdbcTemplate jdbc;
    private final JobSeekerResumeService resumes;
    private final ObjectMapper json;
    private final NotificationService notifications;

    public JobSeekerApplicationService(JdbcTemplate jdbc, JobSeekerResumeService resumes, ObjectMapper json,
                                      NotificationService notifications) {
        this.jdbc = jdbc;
        this.resumes = resumes;
        this.json = json;
        this.notifications = notifications;
    }

    public record Application(String id, String jobId, String title, String company, String location, String status,
                              Instant appliedAt, Instant updatedAt, String resumeTitle, Contact contact,
                              SalaryExpectation expectedSalary, String salaryCurrency, String vacancyStatus, String decisionMessage,
                              String category, String employmentType, String experienceType,
                              BigDecimal salaryMin, BigDecimal salaryMax, String minimumQualificationLevel,
                              boolean hasResumePdf, boolean aiAssistLowMatch, Integer resultResponseDays,
                              String noUpdateOutcome) {}
    public record SalaryExpectation(
            @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal min,
            @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal max,
            @NotNull @Pattern(regexp = "WEEK|MONTH|YEAR") String period) {}
    public record Contact(String name, String position, String email, String phone) {}
    public record ResumeReview(Map<String, Object> resume, String revision) {}

    public List<Application> list(String owner) {
        // Sort the mapped summaries to keep resume snapshot expressions out of MySQL's sort buffer.
        return jdbc.query(APPLICATIONS, this::application, owner).stream()
                .sorted(Comparator.comparing(Application::appliedAt).thenComparing(Application::id).reversed())
                .toList();
    }

    public Application get(String owner, String id) {
        return jdbc.query(APPLICATIONS + " AND a.ApplicationID = ?", this::application, owner, id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found."));
    }

    @Transactional
    public Application withdraw(String owner, String id) {
        var current = jdbc.query("""
                SELECT Application_Status, Updated_At FROM JOB_APPLICATION
                WHERE ApplicationID = ? AND JOB_SEEKER_UserID = ? FOR UPDATE
                """, (row, index) -> new ApplicationStatus(row.getString("Application_Status"),
                row.getTimestamp("Updated_At")), id, owner).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found."));

        if ("WITHDRAWN".equals(current.status())) return get(owner, id);
        if (!List.of("SUBMITTED", "IN_REVIEW", "SHORTLISTED").contains(current.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This application has already received a final decision.");
        }
        jdbc.update("""
                UPDATE JOB_APPLICATION SET Application_Status = 'WITHDRAWN', Updated_At = CURRENT_TIMESTAMP,
                    Decision_Message = NULL
                WHERE ApplicationID = ? AND JOB_SEEKER_UserID = ?
                """, id, owner);
        jdbc.update("""
                INSERT INTO JOB_APPLICATION_STATUS_EVENT
                    (ApplicationID, Previous_Status, Previous_Updated_At, Application_Status)
                VALUES (?, ?, ?, 'WITHDRAWN')
                """, id, current.status(), current.updatedAt());
        return get(owner, id);
    }

    private record ApplicationStatus(String status, Timestamp updatedAt) {}

    public ResumeReview reviewResume(String owner, String resumeId) {
        Map<String, Object> resume = resumes.get(owner, resumeId);
        if (!"READY".equals(resume.get("status"))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Complete this resume before applying.");
        }
        return new ResumeReview(resume, revision(json.writeValueAsString(resume)));
    }

    public Map<String, Object> submittedResume(String owner, String applicationId) {
        String snapshot = jdbc.query("""
                SELECT Resume_Snapshot FROM JOB_APPLICATION
                WHERE ApplicationID = ? AND JOB_SEEKER_UserID = ?
                """, result -> result.next() ? result.getString("Resume_Snapshot") : null, applicationId, owner);
        if (snapshot == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No submitted resume preview is available.");
        }
        return json.readValue(snapshot, new TypeReference<>() {});
    }

    public byte[] submittedResumePdf(String owner, String id) {
        return jdbc.query("""
                SELECT Resume_PDF FROM JOB_APPLICATION WHERE ApplicationID = ? AND JOB_SEEKER_UserID = ?
                """, result -> result.next() ? result.getBytes(1) : null, id, owner);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Application submit(String owner, String jobId, String resumeId, String reviewedRevision, SalaryExpectation salary,
                              List<String> resumePages) {
        var vacancy = numericId(jobId);
        var resumeKey = numericId(resumeId);
        // Serialize applications by the same seeker, including concurrent submissions for the same vacancy.
        if (jdbc.queryForList("SELECT UserID FROM JOB_SEEKER WHERE UserID = ? FOR UPDATE", String.class, owner).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Job seeker account not found.");
        }
        var existing = jdbc.queryForList("""
                SELECT ApplicationID FROM JOB_APPLICATION WHERE JOB_SEEKER_UserID = ? AND JOB_VACANCY_JobID = ?
                ORDER BY Applied_At DESC, ApplicationID DESC LIMIT 1
                """, String.class, owner, vacancy);
        if (!existing.isEmpty()) return get(owner, existing.get(0));
        if (salary != null && salary.min().compareTo(salary.max()) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expected salary maximum must be at least the minimum.");
        }

        if (jdbc.queryForList("""
                SELECT JobID FROM JOB_VACANCY
                WHERE JobID = ? AND Vacancy_Status IN ('PUBLISHED', 'UNDER_REVIEW') AND Closing_Date >= ? FOR UPDATE
                """, BigDecimal.class, vacancy, LocalDate.now(MALAYSIA)).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This vacancy is no longer accepting applications.");
        }
        if (jdbc.queryForList("SELECT ResumeID FROM RESUME WHERE ResumeID = ? AND JOB_SEEKER_UserID = ? FOR UPDATE",
                BigDecimal.class, resumeKey, owner).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume not found.");
        }
        var review = reviewResume(owner, resumeId);
        if (!review.revision().equals(reviewedRevision)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This resume changed. Review it again before submitting.");
        }
        byte[] pdf = SubmittedResumePdf.create(resumePages);

        String id = Long.toString(RANDOM.nextLong(36L * 36 * 36 * 36 * 36 * 36 * 36 * 36 * 36 * 36), 36);
        jdbc.update("""
                INSERT INTO JOB_APPLICATION (ApplicationID, Application_Status, Applied_At, RESUME_ResumeID,
                                             Resume_Snapshot, Resume_PDF, JOB_VACANCY_JobID, JOB_SEEKER_UserID,
                                             Expect_Salary_Min, Expect_Salary_Max, Salary_Currency, Salary_Period)
                VALUES (?, 'SUBMITTED', CURRENT_TIMESTAMP, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, id, resumeKey, json.writeValueAsString(review.resume()), pdf, vacancy, owner,
                salary == null ? null : salary.min(), salary == null ? null : salary.max(),
                salary == null ? null : "MYR", salary == null ? null : salary.period());
        Application application = get(owner, id);
        String recruiterId = jdbc.queryForObject("""
                SELECT RECRUITER_UserID FROM JOB_VACANCY WHERE JobID = ?
                """, String.class, vacancy);
        notifications.notifyUser(owner, "Application submitted",
                "Your application for “" + application.title() + "” at " + application.company()
                        + " was submitted successfully. You can follow its progress in My Applications.",
                "/jobseeker/applications/" + id);
        notifications.notifyUser(recruiterId, "New application received",
                "A job seeker has applied for “" + application.title() + "”. Review the application in your recruiter workspace.",
                "/hr/applicants");
        return application;
    }

    private Application application(ResultSet row, int index) throws SQLException {
        var updated = row.getTimestamp("Updated_At");
        var min = row.getBigDecimal("Expect_Salary_Min");
        var max = row.getBigDecimal("Expect_Salary_Max");
        var salary = min == null || max == null ? null : new SalaryExpectation(min, max, row.getString("Salary_Period"));
        String status = row.getString("Application_Status");
        String vacancyStatus = row.getString("Vacancy_Status");
        Contact contact = "ACCEPTED".equals(status) && !"INACTIVE".equals(vacancyStatus)
                ? new Contact(row.getString("FullName"), row.getString("Job_Position"), row.getString("Email"), row.getString("Phone"))
                : null;
        return new Application(row.getString("ApplicationID"), row.getString("JobID"), row.getString("Job_Title"),
                row.getString("Company_Name"), row.getString("Location"), row.getString("Application_Status"),
                row.getTimestamp("Applied_At").toInstant(), updated == null ? null : updated.toInstant(),
                row.getString("ResumeTitle"), contact, salary, row.getString("Salary_Currency"), vacancyStatus,
                row.getString("Decision_Message"), row.getString("Job_Category"), row.getString("Employment_Type"),
                row.getString("Exp_Req_Type"), row.getBigDecimal("Salary_Min"), row.getBigDecimal("Salary_Max"),
                row.getString("Min_Qualification_Level"), row.getBoolean("HasResumePdf"),
                "Y".equals(row.getString("AI_Assist_Low_Match")), row.getObject("Result_Response_Days", Integer.class),
                row.getString("No_Update_Outcome"));
    }

    private static BigDecimal numericId(String value) {
        if (value == null || !value.matches("[0-9]{1,38}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid vacancy or resume ID.");
        }
        return new BigDecimal(value);
    }

    private static String revision(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
