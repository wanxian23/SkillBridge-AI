package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerVacancy.Match;
import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.type.TypeReference;

import java.sql.ResultSet;
import java.sql.Timestamp;
import java.math.BigDecimal;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Comparator;
import java.util.Map;
import java.util.Set;

@Service
public class RecruiterApplicationService {
    private static final Set<String> DECISIONS = Set.of("IN_REVIEW", "SHORTLISTED", "ACCEPTED", "REJECTED");
    private static final Set<String> MESSAGE_REQUIRED = Set.of("SHORTLISTED", "ACCEPTED", "REJECTED");
    private static final String APPLICATION_COLUMNS = """
            SELECT a.ApplicationID, a.Application_Status, a.Applied_At, a.Updated_At,
                   a.Expect_Salary_Min, a.Expect_Salary_Max, a.Salary_Period,
                   v.JobID, v.Job_Title, seeker.UserID AS SeekerID, seeker.FullName, seeker.Email,
                   v.AI_Assist_Low_Match,
                   EXISTS (SELECT 1 FROM JOB_SEEKER j WHERE j.UserID = seeker.UserID
                           AND j.Profile_Visibility = 'Y' AND j.Profile_Photo_Data IS NOT NULL) AS HasProfilePhoto
            """;
    static final String APPLICATION_SOURCE = """
            FROM JOB_APPLICATION a
            JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
            JOIN `USER` seeker ON seeker.UserID = a.JOB_SEEKER_UserID
            WHERE v.RECRUITER_UserID = ?
            """;

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final JobSeekerVacancyService vacancies;
    private final JobSeekerProfileRepository profiles;
    private final NotificationService notifications;

    public RecruiterApplicationService(JdbcTemplate jdbc, ObjectMapper json, JobSeekerVacancyService vacancies,
                                       JobSeekerProfileRepository profiles, NotificationService notifications) {
        this.jdbc = jdbc;
        this.json = json;
        this.vacancies = vacancies;
        this.profiles = profiles;
        this.notifications = notifications;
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

    @Transactional(readOnly = true)
    public byte[] applicantPhoto(String recruiter, String id) {
        requireApproved(recruiter);
        return jdbc.query("""
                SELECT j.Profile_Photo_Data
                FROM JOB_APPLICATION a
                JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
                JOIN JOB_SEEKER j ON j.UserID = a.JOB_SEEKER_UserID
                WHERE v.RECRUITER_UserID = ? AND a.ApplicationID = ? AND j.Profile_Visibility = 'Y'
                """, result -> result.next() ? result.getBytes(1) : null, recruiter, id);
    }

    @Transactional(readOnly = true)
    public byte[] submittedResumePdf(String recruiter, String id) {
        requireApproved(recruiter);
        return jdbc.query("SELECT a.Resume_PDF " + APPLICATION_SOURCE + " AND a.ApplicationID = ?",
                result -> result.next() ? result.getBytes(1) : null, recruiter, id);
    }

    @Transactional
    public Application update(String recruiter, String id, String status, String message) {
        requireApproved(recruiter);
        if (status == null || !DECISIONS.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid application status.");
        }
        Application current = find(recruiter, id);
        boolean sameStatus = current.status().equals(status);
        boolean addMissingMessage = sameStatus && current.needsDecisionMessage();
        if (sameStatus && !addMissingMessage) return current;
        if (!addMissingMessage && Set.of("ACCEPTED", "REJECTED", "WITHDRAWN").contains(current.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This application is already closed.");
        }
        String decisionMessage = null;
        if (MESSAGE_REQUIRED.contains(status)) {
            if (message == null || message.isBlank() || message.length() > 2000) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a message to the applicant of up to 2,000 characters.");
            }
            decisionMessage = message.strip();
        }
        int changed = addMissingMessage ? jdbc.update("""
                UPDATE JOB_APPLICATION a
                JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
                SET a.Decision_Message = ?
                WHERE a.ApplicationID = ? AND v.RECRUITER_UserID = ? AND a.Application_Status = ?
                  AND (a.Decision_Message IS NULL OR TRIM(a.Decision_Message) = '')
                """, decisionMessage, id, recruiter, current.status()) : jdbc.update("""
                UPDATE JOB_APPLICATION a
                JOIN JOB_VACANCY v ON v.JobID = a.JOB_VACANCY_JobID
                SET a.Application_Status = ?, a.Decision_Message = ?, a.Updated_At = CURRENT_TIMESTAMP
                WHERE a.ApplicationID = ? AND v.RECRUITER_UserID = ? AND a.Application_Status = ?
                """, status, decisionMessage, id, recruiter, current.status());
        if (changed == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Application changed. Refresh and try again.");
        }
        if (!sameStatus) {
            jdbc.update("""
                    INSERT INTO JOB_APPLICATION_STATUS_EVENT
                        (ApplicationID, Previous_Status, Previous_Updated_At, Application_Status)
                    VALUES (?, ?, ?, ?)
                    """, id, current.status(),
                    current.updatedAt() == null ? null : Timestamp.from(current.updatedAt()), status);
        }
        var updated = findRow(recruiter, id);
        String title = updated.application().title();
        String statusLabel = switch (status) {
            case "IN_REVIEW" -> "in review";
            case "SHORTLISTED" -> "shortlisted";
            case "ACCEPTED" -> "approved";
            default -> "rejected";
        };
        notifications.notifyUser(updated.seekerId(), "Application status updated",
                addMissingMessage ? "The recruiter added a message to your application for “" + title
                        + "”. Sign in to SkillBridge AI to read it."
                        : "The status of your application for “" + title + "” is now " + statusLabel
                                + ". Sign in to SkillBridge AI to view the latest details.",
                "/jobseeker/applications/" + id);
        return score(updated, true);
    }

    private Application find(String recruiter, String id) {
        return score(findRow(recruiter, id), true);
    }

    private ApplicationRow findRow(String recruiter, String id) {
        return jdbc.query(APPLICATION_COLUMNS + """
                , a.Resume_Snapshot, a.Resume_PDF IS NOT NULL AS HasResumePdf, seeker.Phone, a.Decision_Message,
                  (SELECT j.DateOfBirth FROM JOB_SEEKER j
                   WHERE j.UserID = seeker.UserID AND j.Profile_Visibility = 'Y') AS SharedBirthDate
                """ + APPLICATION_SOURCE + " AND a.ApplicationID = ?",
                (result, index) -> map(result, true), recruiter, id)
                .stream().findFirst().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found."));
    }

    @Transactional(readOnly = true)
    public AssistantContext assistantContext(String recruiter, String id) {
        requireApproved(recruiter);
        var row = findRow(recruiter, id);
        var profile = profiles.getDetails(row.seekerId());
        Map<String, Object> evidence = new LinkedHashMap<>();
        if ("Y".equals(profile.visibility())) {
            var additional = profiles.getAdditionalProfile(row.seekerId());
            evidence.put("location", profile.location());
            evidence.put("careerInterests", profile.interest());
            evidence.put("careerSummary", profile.summary());
            evidence.put("employmentStatus", profile.employment());
            evidence.put("skillsSummary", profile.skills());
            evidence.put("skillEvidence", profile.evidence());
            evidence.put("preferredLocation", additional.preferredLocation());
            evidence.put("preferredWorkMode", additional.preferredWorkMode());
            evidence.put("preferredEmploymentType", additional.preferredEmploymentType());
            evidence.put("noticePeriodDays", additional.noticePeriodDays());
            evidence.put("educationLevel", additional.educationLevel());
            evidence.put("graduationYear", additional.graduationYear());
            evidence.put("linkedInUrl", additional.linkedInUrl());
            evidence.put("portfolioUrl", additional.portfolioUrl());
            evidence.put("education", profiles.listEducation(row.seekerId()).stream().limit(12).toList());
            evidence.put("experience", profiles.listExperience(row.seekerId()).stream().limit(12).toList());
            evidence.put("skills", profiles.listSkills(row.seekerId()).stream().limit(50).toList());
        }
        return new AssistantContext(score(row, true), evidence);
    }

    void requireApproved(String recruiter) {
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
        return new Application(item.id(), item.jobId(), item.title(), item.name(), item.email(), item.phone(), item.age(), item.status(),
                item.appliedAt(), item.updatedAt(), item.salaryMin(), item.salaryMax(), item.salaryPeriod(), item.resume(),
                match.score(), match.status(), includeBreakdown ? match : null, item.needsDecisionMessage(),
                item.hasProfilePhoto(), item.hasResumePdf(), item.aiAssistLowMatch());
    }

    private ApplicationRow map(ResultSet row, boolean includeResume) throws SQLException {
        String snapshot = includeResume ? row.getString("Resume_Snapshot") : null;
        Map<String, Object> resume = snapshot == null ? null : json.readValue(snapshot, new TypeReference<>() {});
        var updated = row.getTimestamp("Updated_At");
        LocalDate birthDate = includeResume ? row.getObject("SharedBirthDate", LocalDate.class) : null;
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kuala_Lumpur"));
        Integer age = birthDate != null && birthDate.isBefore(today) ? Period.between(birthDate, today).getYears() : null;
        String status = row.getString("Application_Status");
        String message = includeResume ? row.getString("Decision_Message") : null;
        boolean needsDecisionMessage = includeResume && MESSAGE_REQUIRED.contains(status) && (message == null || message.isBlank());
        return new ApplicationRow(row.getString("SeekerID"), new Application(row.getString("ApplicationID"), row.getString("JobID"), row.getString("Job_Title"),
                row.getString("FullName"), includeResume ? row.getString("Email") : null,
                includeResume ? row.getString("Phone") : null, age,
                status, row.getTimestamp("Applied_At").toInstant(),
                updated == null ? null : updated.toInstant(), row.getBigDecimal("Expect_Salary_Min"),
                row.getBigDecimal("Expect_Salary_Max"), row.getString("Salary_Period"), resume, null, null, null,
                needsDecisionMessage, row.getBoolean("HasProfilePhoto"), includeResume && row.getBoolean("HasResumePdf"),
                "Y".equals(row.getString("AI_Assist_Low_Match"))));
    }

    private record ApplicationRow(String seekerId, Application application) {}

    public record AssistantContext(Application application, Map<String, Object> profileEvidence) {}

    public record Application(String id, String jobId, String title, String name, String email, String phone, Integer age, String status,
                              Instant appliedAt, Instant updatedAt, java.math.BigDecimal salaryMin,
                              java.math.BigDecimal salaryMax, String salaryPeriod, Map<String, Object> resume,
                              BigDecimal matchScore, String matchStatus, Match match, boolean needsDecisionMessage,
                              boolean hasProfilePhoto, boolean hasResumePdf, boolean aiAssistLowMatch) {}
}
