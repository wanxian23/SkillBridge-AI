package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerVacancy.Match;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.type.TypeReference;

import java.sql.ResultSet;
import java.math.BigDecimal;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Comparator;
import java.util.Map;
import java.util.Set;

@Service
public class RecruiterApplicationService {
    private static final Set<String> DECISIONS = Set.of("IN_REVIEW", "SHORTLISTED", "ACCEPTED", "REJECTED");
    private static final String APPLICATION_COLUMNS = """
            SELECT a.ApplicationID, a.Application_Status, a.Applied_At, a.Updated_At,
                   a.Expect_Salary_Min, a.Expect_Salary_Max, a.Salary_Period,
                   v.JobID, v.Job_Title, seeker.UserID AS SeekerID, seeker.FullName, seeker.Email
            """;
    private static final String APPLICATION_SOURCE = """
            FROM JOB_APPLICATION a
            JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
            JOIN `USER` seeker ON seeker.UserID = a.JOB_SEEKER_UserID
            WHERE v.RECRUITER_UserID = ?
            """;

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final JobSeekerVacancyService vacancies;

    public RecruiterApplicationService(JdbcTemplate jdbc, ObjectMapper json, JobSeekerVacancyService vacancies) {
        this.jdbc = jdbc;
        this.json = json;
        this.vacancies = vacancies;
    }

    @Transactional(readOnly = true)
    public List<Application> list(String recruiter, String vacancyId) {
        requireApproved(recruiter);
        boolean filtered = vacancyId != null && !vacancyId.isBlank();
        if (filtered && !vacancyId.matches("[0-9]{1,38}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid vacancy ID.");
        }
        var args = filtered ? new Object[]{recruiter, new BigDecimal(vacancyId)} : new Object[]{recruiter};
        return jdbc.query(APPLICATION_COLUMNS + APPLICATION_SOURCE + (filtered ? " AND v.JobID = ?" : "")
                        + " ORDER BY a.Applied_At DESC, a.ApplicationID DESC", (row, index) -> map(row, false), args)
                .stream().map(row -> score(row, false))
                .sorted(Comparator.comparing(Application::matchScore, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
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
        return find(recruiter, id);
    }

    private Application find(String recruiter, String id) {
        var row = jdbc.query(APPLICATION_COLUMNS + ", a.Resume_Snapshot, seeker.Phone\n" + APPLICATION_SOURCE + " AND a.ApplicationID = ?",
                (result, index) -> map(result, true), recruiter, id)
                .stream().findFirst().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found."));
        return score(row, true);
    }

    private void requireApproved(String recruiter) {
        Integer count = jdbc.queryForObject("""
                SELECT COUNT(*) FROM COMPANY_VERIFICATION WHERE RECRUITER_UserID = ? AND Status = 'APPROVED'
                """, Integer.class, recruiter);
        if (count == null || count == 0) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Company verification must be approved.");
        }
    }

    private Application score(ApplicationRow row, boolean includeBreakdown) {
        var item = row.application();
        var match = vacancies.detail(item.jobId(), row.seekerId()).match();
        return new Application(item.id(), item.jobId(), item.title(), item.name(), item.email(), item.phone(), item.status(),
                item.appliedAt(), item.updatedAt(), item.salaryMin(), item.salaryMax(), item.salaryPeriod(), item.resume(),
                match.score(), match.status(), includeBreakdown ? match : null);
    }

    private ApplicationRow map(ResultSet row, boolean includeResume) throws SQLException {
        String snapshot = includeResume ? row.getString("Resume_Snapshot") : null;
        Map<String, Object> resume = snapshot == null ? null : json.readValue(snapshot, new TypeReference<>() {});
        var updated = row.getTimestamp("Updated_At");
        return new ApplicationRow(row.getString("SeekerID"), new Application(row.getString("ApplicationID"), row.getString("JobID"), row.getString("Job_Title"),
                row.getString("FullName"), includeResume ? row.getString("Email") : null,
                includeResume ? row.getString("Phone") : null,
                row.getString("Application_Status"), row.getTimestamp("Applied_At").toInstant(),
                updated == null ? null : updated.toInstant(), row.getBigDecimal("Expect_Salary_Min"),
                row.getBigDecimal("Expect_Salary_Max"), row.getString("Salary_Period"), resume, null, null, null));
    }

    private record ApplicationRow(String seekerId, Application application) {}

    public record Application(String id, String jobId, String title, String name, String email, String phone, String status,
                              Instant appliedAt, Instant updatedAt, java.math.BigDecimal salaryMin,
                              java.math.BigDecimal salaryMax, String salaryPeriod, Map<String, Object> resume,
                              BigDecimal matchScore, String matchStatus, Match match) {}
}
