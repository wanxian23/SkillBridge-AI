package com.skillbridge.backend.service;

import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import com.skillbridge.backend.repository.RecruiterVacancyRepository;
import com.skillbridge.backend.dto.VacancyResponse;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

@Service
public class VacancyModerationService {
    private static final ZoneId MALAYSIA = ZoneId.of("Asia/Kuala_Lumpur");
    private static final String COLUMNS = """
            SELECT v.JobID, v.Job_Title, r.Company_Name, v.Vacancy_Status,
                   (SELECT COUNT(*) FROM VACANCY_REPORT report WHERE report.JOB_VACANCY_JobID = v.JobID) AS Report_Count
            """;
    private static final String SOURCE = """
            FROM JOB_VACANCY v JOIN RECRUITER r ON r.UserID = v.RECRUITER_UserID
            WHERE v.Vacancy_Status IN ('PUBLISHED', 'UNDER_REVIEW', 'INACTIVE')
            """;
    private final JdbcTemplate jdbc;
    private final JobSeekerProfileRepository profiles;
    private final RecruiterVacancyRepository vacancies;

    public VacancyModerationService(JdbcTemplate jdbc, JobSeekerProfileRepository profiles,
                                    RecruiterVacancyRepository vacancies) {
        this.jdbc = jdbc;
        this.profiles = profiles;
        this.vacancies = vacancies;
    }

    @Transactional
    public Submission report(String vacancyId, String seekerId, String reason) {
        BigDecimal id = parseId(vacancyId);
        if (!profiles.lockAccount(seekerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Job seeker account not found.");
        }
        profiles.ensureSeekerProfile(seekerId);
        String status = jdbc.query("""
                SELECT v.Vacancy_Status FROM JOB_VACANCY v WHERE v.JobID = ?
                  AND (v.Vacancy_Status = 'UNDER_REVIEW' OR (v.Vacancy_Status = 'PUBLISHED' AND (v.Closing_Date >= ? OR EXISTS (
                      SELECT 1 FROM JOB_APPLICATION a
                      WHERE a.JOB_VACANCY_JobID = v.JobID AND a.JOB_SEEKER_UserID = ?
                  )))) FOR UPDATE
                """, (row, index) -> row.getString(1), id,
                LocalDate.now(MALAYSIA).atStartOfDay(), seekerId)
                .stream().findFirst().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.NOT_FOUND, "This vacancy is unavailable for reporting."));
        if ("UNDER_REVIEW".equals(status)) {
            boolean alreadyReported = Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS (SELECT 1 FROM VACANCY_REPORT WHERE JOB_VACANCY_JobID = ? AND JOB_SEEKER_UserID = ?)
                    """, Boolean.class, id, seekerId));
            if (alreadyReported) return new Submission(false);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This vacancy is already under review.");
        }
        try {
            jdbc.update("""
                    INSERT INTO VACANCY_REPORT (JOB_VACANCY_JobID, JOB_SEEKER_UserID, Reason)
                    VALUES (?, ?, ?)
                    """, id, seekerId, reason.strip());
        } catch (DuplicateKeyException duplicate) {
            pause(id);
            return new Submission(false);
        }
        pause(id);
        return new Submission(true);
    }

    private void pause(BigDecimal id) {
        jdbc.update("UPDATE JOB_VACANCY SET Vacancy_Status = 'UNDER_REVIEW' WHERE JobID = ?", id);
    }

    @Transactional(readOnly = true)
    public List<Listing> list() {
        return jdbc.query(COLUMNS + SOURCE + " ORDER BY (v.Vacancy_Status = 'UNDER_REVIEW') DESC, v.Posted_At DESC",
                (row, index) -> listing(row));
    }

    @Transactional(readOnly = true)
    public Review get(String vacancyId) {
        BigDecimal id = parseId(vacancyId);
        var listing = jdbc.query(COLUMNS + ", v.RECRUITER_UserID\n" + SOURCE + " AND v.JobID = ?",
                (row, index) -> new OwnedListing(listing(row), row.getString("RECRUITER_UserID")), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vacancy not found."));
        VacancyResponse vacancy = vacancies.find(listing.recruiterId(), id);
        if (vacancy == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Vacancy not found.");
        List<Report> reports = jdbc.query("""
                SELECT Reason, Reported_At FROM VACANCY_REPORT WHERE JOB_VACANCY_JobID = ?
                ORDER BY Reported_At DESC
                """, (row, index) -> new Report(row.getString("Reason"), row.getObject("Reported_At", LocalDateTime.class)), id);
        return new Review(listing.summary(), vacancy, reports);
    }

    @Transactional
    public void deactivate(String vacancyId) {
        int changed = jdbc.update("""
                UPDATE JOB_VACANCY v SET Vacancy_Status = 'INACTIVE'
                WHERE v.JobID = ? AND v.Vacancy_Status = 'UNDER_REVIEW'
                """, parseId(vacancyId));
        if (changed == 0 && !"Inactive".equals(get(vacancyId).listing().status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The vacancy has no reports to review.");
        }
    }

    private static Listing listing(ResultSet row) throws SQLException {
        int count = row.getInt("Report_Count");
        String status = switch (row.getString("Vacancy_Status")) {
            case "INACTIVE" -> "Inactive";
            case "UNDER_REVIEW" -> "Flagged";
            default -> "Published";
        };
        return new Listing(row.getBigDecimal("JobID").toPlainString(), row.getString("Job_Title"),
                row.getString("Company_Name"), status, count);
    }

    private static BigDecimal parseId(String id) {
        if (!id.matches("[0-9]{1,38}")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid vacancy ID.");
        return new BigDecimal(id);
    }

    public record Submission(boolean created) {}
    public record Listing(String id, String title, String employer, String status, int reportCount) {}
    private record OwnedListing(Listing summary, String recruiterId) {}
    public record Report(String reason, LocalDateTime reportedAt) {}
    public record Review(Listing listing, VacancyResponse vacancy, List<Report> reports) {}
}
