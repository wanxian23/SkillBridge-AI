package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerVacancy.Match;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
public class RecruiterApplicantReportService {
    public static final int MAX_BATCH_SIZE = 50;
    private static final Set<String> FIELDS = Set.of("vacancy", "status", "appliedAt", "updatedAt", "decisionMessage",
            "email", "phone", "education", "experience", "skills", "expectedSalary", "matchScore", "matchBreakdown", "history");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMM uuuu, h:mm a", Locale.forLanguageTag("en-MY"))
            .withZone(ZoneId.of("Asia/Kuala_Lumpur"));

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final RecruiterApplicationService applications;
    private final JobSeekerVacancyService vacancies;

    public RecruiterApplicantReportService(JdbcTemplate jdbc, ObjectMapper json,
            RecruiterApplicationService applications, JobSeekerVacancyService vacancies) {
        this.jdbc = jdbc;
        this.json = json;
        this.applications = applications;
        this.vacancies = vacancies;
    }

    @Transactional(readOnly = true)
    public Report report(String recruiter, List<String> ids, List<String> fields) {
        applications.requireApproved(recruiter);
        if (ids == null || ids.isEmpty() || ids.size() > MAX_BATCH_SIZE
                || ids.stream().anyMatch(id -> id == null || id.isBlank() || id.length() > 10)
                || ids.stream().distinct().count() != ids.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select 1 to 50 distinct applications per request.");
        }
        if (fields == null || fields.stream().anyMatch(field -> field == null || !FIELDS.contains(field))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select supported report fields.");
        }
        Map<String, ApplicationData> rows = applicationRows(recruiter, ids, fields);
        if (rows.size() != ids.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more selected applications could not be found.");
        }
        Map<String, List<StatusEvent>> events = fields.contains("history") ? statusEvents(ids) : Map.of();
        boolean includeMatch = fields.contains("matchScore") || fields.contains("matchBreakdown");
        return new Report(ids.stream().map(id -> {
            ApplicationData row = rows.get(id);
            Match match = includeMatch ? vacancies.detail(row.jobId(), row.seekerId()).match() : null;
            Map<String, Object> selected = new LinkedHashMap<>();
            for (String field : fields) {
                selected.put(field, fieldValue(field, row, match, events.getOrDefault(id, List.of())));
            }
            return new ReportApplication(id, row.name(), row.hasResumePdf(), selected);
        }).toList());
    }

    private Map<String, ApplicationData> applicationRows(String recruiter, List<String> ids, List<String> fields) {
        boolean includeSnapshot = fields.contains("education") || fields.contains("experience") || fields.contains("skills");
        var parameters = new ArrayList<String>();
        parameters.add(recruiter);
        parameters.addAll(ids);
        String projection = """
                SELECT a.ApplicationID, a.Application_Status, a.Applied_At, a.Updated_At,
                       a.Expect_Salary_Min, a.Expect_Salary_Max, a.Salary_Currency, a.Salary_Period,
                       a.Resume_PDF IS NOT NULL AS HasResumePdf, v.JobID, v.Job_Title,
                       seeker.UserID AS SeekerID, seeker.FullName
                """
                + (fields.contains("decisionMessage") ? ", a.Decision_Message" : ", NULL AS Decision_Message")
                + (fields.contains("email") ? ", seeker.Email" : ", NULL AS Email")
                + (fields.contains("phone") ? ", seeker.Phone" : ", NULL AS Phone")
                + (includeSnapshot ? ", a.Resume_Snapshot" : ", NULL AS Resume_Snapshot") + "\n";
        return jdbc.query(projection + RecruiterApplicationService.APPLICATION_SOURCE
                        + " AND a.ApplicationID IN (" + placeholders(ids.size()) + ")",
                (row, index) -> applicationData(row), parameters.toArray())
                .stream().collect(Collectors.toMap(ApplicationData::id, row -> row));
    }

    private ApplicationData applicationData(ResultSet row) throws SQLException {
        String snapshot = row.getString("Resume_Snapshot");
        Map<String, Object> resume = snapshot == null ? null : json.readValue(snapshot, new TypeReference<>() {});
        return new ApplicationData(row.getString("ApplicationID"), row.getString("JobID"),
                row.getString("SeekerID"), row.getString("FullName"), row.getString("Job_Title"),
                row.getString("Application_Status"), instant(row, "Applied_At"), instant(row, "Updated_At"),
                row.getString("Decision_Message"), row.getString("Email"), row.getString("Phone"), resume == null ? Map.of() : resume,
                row.getBigDecimal("Expect_Salary_Min"), row.getBigDecimal("Expect_Salary_Max"),
                row.getString("Salary_Currency"), row.getString("Salary_Period"), row.getBoolean("HasResumePdf"));
    }

    private Map<String, List<StatusEvent>> statusEvents(List<String> ids) {
        return jdbc.query("""
                SELECT ApplicationID, Previous_Status, Previous_Updated_At, Application_Status, Changed_At
                FROM JOB_APPLICATION_STATUS_EVENT WHERE ApplicationID IN (
                """ + placeholders(ids.size()) + ") ORDER BY Changed_At, EventID",
                (row, index) -> new StatusEvent(row.getString("ApplicationID"), row.getString("Previous_Status"),
                        instant(row, "Previous_Updated_At"), row.getString("Application_Status"),
                        instant(row, "Changed_At")), ids.toArray())
                .stream().collect(Collectors.groupingBy(StatusEvent::id));
    }

    private static String placeholders(int count) {
        return String.join(", ", Collections.nCopies(count, "?"));
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        var timestamp = row.getTimestamp(column);
        return timestamp == null ? null : timestamp.toInstant();
    }

    private static String date(Instant date) {
        return date == null ? null : DATE.format(date);
    }

    private static Object fieldValue(String field, ApplicationData row, Match match, List<StatusEvent> events) {
        return switch (field) {
            case "vacancy" -> row.vacancy();
            case "status" -> status(row.status());
            case "appliedAt" -> date(row.appliedAt());
            case "updatedAt" -> date(row.updatedAt());
            case "decisionMessage" -> row.decisionMessage();
            case "email" -> row.email();
            case "phone" -> row.phone();
            case "education" -> education(row.resume());
            case "experience" -> experience(row.resume());
            case "skills" -> skills(row.resume());
            case "expectedSalary" -> salary(row);
            case "matchScore" -> match.score() == null ? null : number(match.score()) + "%"
                    + ("PROVISIONAL".equals(match.status()) ? " (provisional)" : "");
            case "matchBreakdown" -> matchBreakdown(match);
            case "history" -> history(row, events);
            default -> throw new IllegalArgumentException("Unsupported report field.");
        };
    }

    private static List<String> education(Map<String, Object> resume) {
        return entries(resume, "education", entry -> join("\n",
                join(" · ", text(entry, "qualification"), text(entry, "institution"), text(entry, "qualificationLevel"),
                        text(entry, "fieldOfStudy"), text(entry, "result"), dates(entry, "startDate", "endDate")),
                text(entry, "additionalDetails")),
                join(" · ", text(resume, "qualification"), text(resume, "institution"), dates(resume, "startYear", "endYear")));
    }

    private static List<String> experience(Map<String, Object> resume) {
        List<String> work = entries(resume, "experience", entry -> join("\n",
                join(" · ", text(entry, "jobTitle"), text(entry, "company"), text(entry, "employmentType"),
                        dates(entry, "startDate", "endDate"), text(entry, "dates")), text(entry, "responsibilities")),
                join("\n", join(" · ", text(resume, "position"), text(resume, "company"),
                        text(resume, "dates")), text(resume, "description")));
        return Stream.concat(work.stream(), Stream.of(text(resume, "extraWork")))
                .filter(value -> !value.isBlank()).toList();
    }

    private static List<String> skills(Map<String, Object> resume) {
        List<String> skills = entries(resume, "skillEntries", entry -> join("\n",
                join(" · ", text(entry, "name"), text(entry, "proficiency")), text(entry, "description")), "");
        return Stream.concat(skills.stream(), Stream.of(text(resume, "skills")))
                .filter(value -> !value.isBlank()).toList();
    }

    private static List<String> entries(Map<String, Object> resume, String key,
            Function<Map<?, ?>, String> format, String legacy) {
        if (resume.get(key) instanceof List<?> items) {
            return items.stream().filter(Map.class::isInstance).map(item -> format.apply((Map<?, ?>) item))
                    .filter(value -> !value.isBlank()).toList();
        }
        return legacy.isBlank() ? List.of() : List.of(legacy);
    }

    private static String dates(Map<?, ?> entry, String start, String end) {
        return join(" – ", text(entry, start), text(entry, end));
    }

    private static String text(Map<?, ?> values, String key) {
        return values.get(key) instanceof String value ? value.strip() : "";
    }

    private static String join(String delimiter, String... values) {
        return Stream.of(values).filter(value -> value != null && !value.isBlank()).collect(Collectors.joining(delimiter));
    }

    private static String salary(ApplicationData row) {
        if (row.salaryMin() == null) return null;
        String amount = number(row.salaryMin());
        if (row.salaryMax() != null && row.salaryMax().compareTo(row.salaryMin()) != 0) {
            amount += " – " + number(row.salaryMax());
        }
        String currency = row.salaryCurrency() == null || row.salaryCurrency().isBlank() ? "MYR" : row.salaryCurrency();
        return currency + " " + amount + (row.salaryPeriod() == null ? "" : " per " + row.salaryPeriod().toLowerCase(Locale.ROOT));
    }

    private static String number(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }

    private static List<String> matchBreakdown(Match match) {
        return match.categories().stream().map(category -> {
            String label = switch (category.name()) {
                case "SKILLS" -> "Skills";
                case "EDUCATION" -> "Education";
                case "EXPERIENCE" -> "Experience";
                default -> category.name();
            };
            String points = category.weight() == 0 ? "Not applicable" : number(category.earnedPoints().setScale(2, RoundingMode.HALF_UP))
                    + " / " + category.weight() + " points";
            return join("\n", label + " · " + points, category.explanation());
        }).toList();
    }

    private static List<String> history(ApplicationData row, List<StatusEvent> events) {
        List<String> lines = new ArrayList<>();
        lines.add(datedStatus(row.appliedAt(), "Submitted"));
        if (!events.isEmpty()) {
            StatusEvent first = events.get(0);
            if (!"SUBMITTED".equals(first.previousStatus())) {
                lines.add(datedStatus(first.previousUpdatedAt(), status(first.previousStatus()) + " (before history tracking)"));
            }
        }
        for (StatusEvent event : events) {
            lines.add(datedStatus(event.changedAt(), status(event.status())));
        }
        String last = events.isEmpty() ? "SUBMITTED" : events.get(events.size() - 1).status();
        if (!last.equals(row.status())) {
            lines.add(datedStatus(row.updatedAt(), status(row.status()) + " (latest status without a recorded transition)"));
        }
        return lines;
    }

    private static String datedStatus(Instant instant, String status) {
        return join(" · ", date(instant), status);
    }

    private static String status(String value) {
        return switch (value) {
            case "SUBMITTED" -> "Submitted";
            case "IN_REVIEW" -> "In review";
            case "SHORTLISTED" -> "Shortlisted";
            case "ACCEPTED" -> "Approved";
            case "REJECTED" -> "Rejected";
            case "WITHDRAWN" -> "Withdrawn";
            default -> value;
        };
    }

    private record ApplicationData(String id, String jobId, String seekerId, String name, String vacancy,
            String status, Instant appliedAt, Instant updatedAt, String decisionMessage, String email, String phone,
            Map<String, Object> resume, BigDecimal salaryMin, BigDecimal salaryMax, String salaryCurrency,
            String salaryPeriod, boolean hasResumePdf) {}

    private record StatusEvent(String id, String previousStatus, Instant previousUpdatedAt, String status, Instant changedAt) {}

    public record Report(List<ReportApplication> applications) {}

    public record ReportApplication(String id, String name, boolean hasResumePdf, Map<String, Object> fields) {}
}
