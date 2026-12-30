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
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

@Service
public class VacancyModerationService {
    private static final int REPORT_PAGE_SIZE = 5;
    private static final int REPORT_ALERT_THRESHOLD = 3;
    private static final int REPORT_TREND_MONTHS = 6;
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
    private final NotificationService notifications;

    public VacancyModerationService(JdbcTemplate jdbc, JobSeekerProfileRepository profiles,
                                    RecruiterVacancyRepository vacancies, NotificationService notifications) {
        this.jdbc = jdbc;
        this.profiles = profiles;
        this.vacancies = vacancies;
        this.notifications = notifications;
    }

    @Transactional
    public Submission report(String vacancyId, String seekerId, String reason) {
        BigDecimal id = parseId(vacancyId);
        if (!profiles.lockAccount(seekerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Job seeker account not found.");
        }
        profiles.ensureSeekerProfile(seekerId);
        var vacancy = jdbc.query("""
                SELECT v.Vacancy_Status, v.Report_Round, v.Job_Title, v.RECRUITER_UserID,
                       (v.Alerted_Report_Round = v.Report_Round) AS Review_Alerted
                FROM JOB_VACANCY v WHERE v.JobID = ?
                  AND v.Vacancy_Status IN ('PUBLISHED', 'UNDER_REVIEW') AND (v.Closing_Date >= ? OR EXISTS (
                      SELECT 1 FROM JOB_APPLICATION a
                      WHERE a.JOB_VACANCY_JobID = v.JobID AND a.JOB_SEEKER_UserID = ?
                  )) FOR UPDATE
                """, (row, index) -> new ReportingVacancy(row.getString("Vacancy_Status"), row.getLong("Report_Round"),
                row.getString("Job_Title"), row.getString("RECRUITER_UserID"), row.getBoolean("Review_Alerted")), id,
                LocalDate.now(MALAYSIA).atStartOfDay(), seekerId)
                .stream().findFirst().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.NOT_FOUND, "This vacancy is unavailable for reporting."));
        try {
            jdbc.update("""
                    INSERT INTO VACANCY_REPORT (JOB_VACANCY_JobID, JOB_SEEKER_UserID, Report_Round, Reason)
                    VALUES (?, ?, ?, ?)
                    """, id, seekerId, vacancy.round(), reason.strip());
        } catch (DuplicateKeyException duplicate) {
            return new Submission(false);
        }
        if ("PUBLISHED".equals(vacancy.status())) {
            jdbc.update("UPDATE JOB_VACANCY SET Vacancy_Status = 'UNDER_REVIEW' WHERE JobID = ?", id);
        }
        if (!vacancy.reviewAlerted()) notifyAtReportThreshold(id, vacancy);
        return new Submission(true);
    }

    private void notifyAtReportThreshold(BigDecimal id, ReportingVacancy vacancy) {
        // Use a locking read to see reports committed while waiting for the vacancy lock.
        List<String> reporters = jdbc.queryForList("""
                SELECT JOB_SEEKER_UserID FROM VACANCY_REPORT
                WHERE JOB_VACANCY_JobID = ? AND Report_Round = ?
                LIMIT ? FOR UPDATE
                """, String.class, id, vacancy.round(), REPORT_ALERT_THRESHOLD);
        if (reporters.size() < REPORT_ALERT_THRESHOLD) return;

        jdbc.update("UPDATE JOB_VACANCY SET Alerted_Report_Round = ? WHERE JobID = ?", vacancy.round(), id);
        String title = "Vacancy Report Threshold Reached";
        String message = "The vacancy for " + vacancy.title() + " has received at least "
                + REPORT_ALERT_THRESHOLD + " reports in the current review round.";
        notifications.notifyRole("A", title, message + "\n\nReview the reports in Vacancy Moderation.",
                "/admin/vacancies/" + id.toPlainString() + "/review");
        notifications.notifyUser(vacancy.recruiterId(), title,
                message + "\n\nAn administrator will review the reports.",
                "/hr/vacancy/view/" + id.toPlainString());
    }

    @Transactional(readOnly = true)
    public List<Listing> list() {
        return jdbc.query(COLUMNS + SOURCE + " ORDER BY (v.Vacancy_Status = 'UNDER_REVIEW') DESC, v.Posted_At DESC",
                (row, index) -> listing(row));
    }

    @Transactional(readOnly = true)
    public List<MonthlyReportCount> reportTrend() {
        // Reported_At uses the database clock, so use the same calendar for the report window.
        YearMonth current = YearMonth.from(jdbc.queryForObject("SELECT CURRENT_DATE()", LocalDate.class));
        YearMonth first = current.minusMonths(REPORT_TREND_MONTHS - 1L);
        Map<String, Long> counts = new HashMap<>();
        jdbc.query("""
                SELECT DATE_FORMAT(Reported_At, '%Y-%m') AS report_month, COUNT(*) AS total
                FROM VACANCY_REPORT
                WHERE Reported_At >= ? AND Reported_At < ?
                GROUP BY report_month
                """, row -> {
            counts.put(row.getString("report_month"), row.getLong("total"));
        }, first.atDay(1).atStartOfDay(), current.plusMonths(1).atDay(1).atStartOfDay());

        return IntStream.range(0, REPORT_TREND_MONTHS)
                .mapToObj(first::plusMonths)
                .map(YearMonth::toString)
                .map(month -> new MonthlyReportCount(month, counts.getOrDefault(month, 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public Review get(String vacancyId) {
        BigDecimal id = parseId(vacancyId);
        var listing = jdbc.query(COLUMNS + ", v.RECRUITER_UserID\n" + SOURCE + " AND v.JobID = ?",
                (row, index) -> new OwnedListing(listing(row), row.getString("RECRUITER_UserID")), id)
                .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vacancy not found."));
        VacancyResponse vacancy = vacancies.find(listing.recruiterId(), id);
        if (vacancy == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Vacancy not found.");
        return new Review(listing.summary(), vacancy, readReports(id, 0, ReportScope.ALL));
    }

    @Transactional(readOnly = true)
    public ReportPage reports(String vacancyId, int page, ReportScope scope) {
        if (page < 1) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Page must be at least 1.");
        BigDecimal id = parseId(vacancyId);
        int total = jdbc.query("""
                SELECT (SELECT COUNT(*) FROM VACANCY_REPORT r WHERE r.JOB_VACANCY_JobID = v.JobID
                """ + scope.condition + ") AS Report_Count\n" + SOURCE + " AND v.JobID = ?",
                (row, index) -> row.getInt("Report_Count"), id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vacancy not found."));
        int lastPage = total == 0 ? 1 : (total - 1) / REPORT_PAGE_SIZE + 1;
        int currentPage = Math.min(page, lastPage);
        return new ReportPage(readReports(id, (currentPage - 1) * REPORT_PAGE_SIZE, scope),
                currentPage, total, REPORT_PAGE_SIZE);
    }

    private List<Report> readReports(BigDecimal id, int offset, ReportScope scope) {
        return jdbc.query("""
                SELECT r.Reason, r.Reported_At, (r.Report_Round = v.Report_Round) AS Current_Round
                FROM VACANCY_REPORT r JOIN JOB_VACANCY v ON v.JobID = r.JOB_VACANCY_JobID
                WHERE r.JOB_VACANCY_JobID = ?
                """ + scope.condition + "\n" + """
                ORDER BY r.Report_Round DESC, r.Reported_At DESC, r.JOB_SEEKER_UserID DESC
                LIMIT ? OFFSET ?
                """, (row, index) -> new Report(row.getString("Reason"),
                        row.getObject("Reported_At", LocalDateTime.class), row.getBoolean("Current_Round")),
                id, REPORT_PAGE_SIZE, offset);
    }

    @Transactional
    public void deactivate(String vacancyId) {
        BigDecimal id = parseId(vacancyId);
        int changed = jdbc.update("""
                UPDATE JOB_VACANCY v SET Vacancy_Status = 'INACTIVE'
                WHERE v.JobID = ? AND v.Vacancy_Status = 'UNDER_REVIEW'
                """, id);
        if (changed == 0) {
            if (!"Inactive".equals(get(vacancyId).listing().status())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "The vacancy has no reports to review.");
            }
            return;
        }
        notifyVacancyDeactivated(id);
    }

    private void notifyVacancyDeactivated(BigDecimal id) {
        var vacancy = jdbc.queryForObject("""
                SELECT Job_Title, RECRUITER_UserID, Report_Round FROM JOB_VACANCY WHERE JobID = ?
                """, (row, index) -> new DeactivatedVacancy(row.getString("Job_Title"),
                row.getString("RECRUITER_UserID"), row.getLong("Report_Round")), id);
        String title = "Vacancy Deactivated";
        String message = "An administrator deactivated the vacancy for " + vacancy.title() + ".";
        notifications.notifyUser(vacancy.recruiterId(), title,
                message + "\n\nThe vacancy no longer appears in job search or accepts new applications.",
                "/hr/vacancy/view/" + id.toPlainString());

        Map<String, String> applications = new HashMap<>();
        jdbc.query("""
                SELECT JOB_SEEKER_UserID, ApplicationID FROM JOB_APPLICATION
                WHERE JOB_VACANCY_JobID = ?
                ORDER BY Applied_At DESC, ApplicationID DESC
                """, row -> {
            applications.putIfAbsent(row.getString("JOB_SEEKER_UserID"), row.getString("ApplicationID"));
        }, id);
        applications.forEach((seekerId, applicationId) -> notifications.notifyUser(seekerId, title,
                message + "\n\nYou can still view your submitted application in My Applications.",
                "/jobseeker/applications/" + applicationId));

        List<String> reporters = jdbc.queryForList("""
                SELECT JOB_SEEKER_UserID FROM VACANCY_REPORT
                WHERE JOB_VACANCY_JobID = ? AND Report_Round = ?
                """, String.class, id, vacancy.round());
        reporters.stream().filter(seekerId -> !applications.containsKey(seekerId))
                .forEach(seekerId -> notifications.notifyUser(seekerId, title,
                        message + "\n\nThank you for reporting this vacancy.", null));
    }

    @Transactional
    public void restore(String vacancyId, String expectedStatus) {
        int changed = jdbc.update("""
                UPDATE JOB_VACANCY
                SET Vacancy_Status = 'PUBLISHED', Report_Round = Report_Round + 1
                WHERE JobID = ? AND Vacancy_Status = ?
                  AND Vacancy_Status IN ('UNDER_REVIEW', 'INACTIVE')
                """, parseId(vacancyId), expectedStatus);
        if (changed == 0) {
            var current = get(vacancyId).listing();
            if (!"Published".equals(current.status()) || current.reportCount() == 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "The vacancy status changed. Refresh before restoring it.");
            }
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
    private record ReportingVacancy(String status, long round, String title, String recruiterId,
                                    boolean reviewAlerted) {}
    private record DeactivatedVacancy(String title, String recruiterId, long round) {}
    public record Listing(String id, String title, String employer, String status, int reportCount) {}
    public record MonthlyReportCount(String month, long count) {}
    private record OwnedListing(Listing summary, String recruiterId) {}
    public record Report(String reason, LocalDateTime reportedAt, boolean currentRound) {}
    public enum ReportScope {
        ALL(""),
        CURRENT(" AND r.Report_Round = v.Report_Round"),
        PREVIOUS(" AND r.Report_Round < v.Report_Round");

        private final String condition;

        ReportScope(String condition) {
            this.condition = condition;
        }
    }

    public record ReportPage(List<Report> reports, int page, int total, int pageSize) {}
    public record Review(Listing listing, VacancyResponse vacancy, List<Report> reports) {}
}
