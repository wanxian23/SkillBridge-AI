package com.skillbridge.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.type.TypeReference;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class RecruiterApplicationService {
    private static final Set<String> DECISIONS = Set.of("IN_REVIEW", "SHORTLISTED", "ACCEPTED", "REJECTED");
    private static final String APPLICATIONS = """
            SELECT a.ApplicationID, a.Application_Status, a.Applied_At, a.Updated_At,
                   a.Resume_Snapshot, a.Expect_Salary_Min, a.Expect_Salary_Max, a.Salary_Period,
                   v.JobID, v.Job_Title, seeker.FullName, seeker.Email
            FROM JOB_APPLICATION a
            JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
            JOIN `USER` seeker ON seeker.UserID = a.JOB_SEEKER_UserID
            WHERE v.RECRUITER_UserID = ?
            """;

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final NotificationService notifications;

    public RecruiterApplicationService(JdbcTemplate jdbc, ObjectMapper json, NotificationService notifications) {
        this.jdbc = jdbc;
        this.json = json;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<Application> list(String recruiter, String vacancyId) {
        requireApproved(recruiter);
        if (vacancyId == null || vacancyId.isBlank()) {
            return jdbc.query(APPLICATIONS + " ORDER BY a.Applied_At DESC, a.ApplicationID DESC",
                    (row, index) -> map(row, false), recruiter);
        }
        if (!vacancyId.matches("[0-9]{1,38}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid vacancy ID.");
        }
        return jdbc.query(APPLICATIONS + " AND v.JobID = ? ORDER BY a.Applied_At DESC, a.ApplicationID DESC",
                (row, index) -> map(row, false), recruiter, new java.math.BigDecimal(vacancyId));
    }

    @Transactional(readOnly = true)
    public Application get(String recruiter, String id) {
        requireApproved(recruiter);
        return find(recruiter, id);
    }

    @Transactional
    public Application update(String recruiter, String id, String status) {
        requireApproved(recruiter);
        if (status == null || !DECISIONS.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid application status.");
        }
        Application current = find(recruiter, id);
        if (current.status().equals(status)) return current;
        if (Set.of("ACCEPTED", "REJECTED", "WITHDRAWN").contains(current.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This application is already closed.");
        }
        int changed = jdbc.update("""
                UPDATE JOB_APPLICATION a
                JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
                SET a.Application_Status = ?, a.Updated_At = CURRENT_TIMESTAMP
                WHERE a.ApplicationID = ? AND v.RECRUITER_UserID = ? AND a.Application_Status = ?
                """, status, id, recruiter, current.status());
        if (changed == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Application changed. Refresh and try again.");
        }
        Application updated = find(recruiter, id);
        String seekerId = jdbc.queryForObject("""
                SELECT JOB_SEEKER_UserID FROM JOB_APPLICATION WHERE ApplicationID = ?
                """, String.class, id);
        String statusLabel = statusLabel(status);
        notifications.notifyUser(seekerId, "Application update: " + updated.title(),
                "Your application for " + updated.title() + " is now " + statusLabel + ".",
                "/jobseeker/applications/" + id);
        return updated;
    }

    private Application find(String recruiter, String id) {
        return jdbc.query(APPLICATIONS + " AND a.ApplicationID = ?", (row, index) -> map(row, true), recruiter, id)
                .stream().findFirst().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found."));
    }

    private void requireApproved(String recruiter) {
        Integer count = jdbc.queryForObject("""
                SELECT COUNT(*) FROM COMPANY_VERIFICATION WHERE RECRUITER_UserID = ? AND Status = 'APPROVED'
                """, Integer.class, recruiter);
        if (count == null || count == 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Company verification must be approved.");
        }
    }

    private static String statusLabel(String status) {
        return switch (status) {
            case "IN_REVIEW" -> "in review";
            case "SHORTLISTED" -> "shortlisted";
            case "ACCEPTED" -> "accepted";
            case "REJECTED" -> "rejected";
            default -> status.toLowerCase(java.util.Locale.ROOT).replace('_', ' ');
        };
    }

    private Application map(ResultSet row, boolean includeResume) throws SQLException {
        String snapshot = includeResume ? row.getString("Resume_Snapshot") : null;
        Map<String, Object> resume = snapshot == null ? null : json.readValue(snapshot, new TypeReference<>() {});
        var updated = row.getTimestamp("Updated_At");
        return new Application(row.getString("ApplicationID"), row.getString("JobID"), row.getString("Job_Title"),
                row.getString("FullName"), includeResume ? row.getString("Email") : null,
                row.getString("Application_Status"), row.getTimestamp("Applied_At").toInstant(),
                updated == null ? null : updated.toInstant(), row.getBigDecimal("Expect_Salary_Min"),
                row.getBigDecimal("Expect_Salary_Max"), row.getString("Salary_Period"), resume);
    }

    public record Application(String id, String jobId, String title, String name, String email, String status,
                              Instant appliedAt, Instant updatedAt, java.math.BigDecimal salaryMin,
                              java.math.BigDecimal salaryMax, String salaryPeriod, Map<String, Object> resume) {}
}
