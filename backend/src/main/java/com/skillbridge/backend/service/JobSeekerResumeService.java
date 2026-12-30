package com.skillbridge.backend.service;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@Service
public class JobSeekerResumeService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Pattern PHOTO = Pattern.compile("data:image/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}");
    private static final List<String> TEXT_FIELDS = List.of("name", "location", "email", "phone", "objective",
            "qualification", "institution", "startYear", "endYear", "position", "company", "workLocation",
            "dates", "description", "skills", "project", "projectDescription", "extraWork", "skillEvidence",
            "linkedInUrl", "portfolioUrl", "noticePeriodDays", "certifications", "languages", "activities", "referees");
    private static final List<String> EDUCATION_FIELDS = List.of("qualification", "institution", "qualificationLevel",
            "fieldOfStudy", "startDate", "endDate", "result", "location", "additionalDetails");
    private static final List<String> EXPERIENCE_FIELDS = List.of("jobTitle", "company", "employmentType", "location",
            "startDate", "endDate", "dates", "responsibilities");
    private static final List<String> SKILL_FIELDS = List.of("name", "proficiency", "description");
    private static final List<String> PROJECT_FIELDS = List.of("name", "details");

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public JobSeekerResumeService(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public record Summary(String id, String title, String status, Instant createdAt, Instant updatedAt) {}

    public List<Summary> list(String owner) {
        return jdbc.query("""
                SELECT ResumeID, Resume_Title, Resume_Status, Created_At, Updated_At FROM RESUME
                WHERE JOB_SEEKER_UserID = ?
                ORDER BY COALESCE(Updated_At, Created_At) DESC, ResumeID DESC
                """, (row, index) -> {
            var updatedAt = row.getTimestamp("Updated_At");
            return new Summary(row.getString("ResumeID"), row.getString("Resume_Title"), row.getString("Resume_Status"),
                    row.getTimestamp("Created_At").toInstant(), updatedAt == null ? null : updatedAt.toInstant());
        }, owner);
    }

    public Map<String, Object> get(String owner, String id) {
        return jdbc.query("""
                SELECT ResumeID, Resume_Title, Resume_Content, Resume_Status, Generated_By_AI FROM RESUME
                WHERE JOB_SEEKER_UserID = ? AND ResumeID = ?
                """, (row, index) -> {
            Map<String, Object> content = json.readValue(row.getString("Resume_Content"), new TypeReference<>() {});
            return response(content, row.getString("ResumeID"), row.getString("Resume_Title"),
                    row.getString("Resume_Status"), "Y".equals(row.getString("Generated_By_AI")));
        }, owner, numericId(id)).stream().findFirst().orElseThrow(JobSeekerResumeService::notFound);
    }

    @Transactional
    public Map<String, Object> save(String owner, String id, Map<String, Object> input) {
        String title = text(input, "title", 200).strip();
        Map<String, Object> content = new LinkedHashMap<>();
        for (String field : TEXT_FIELDS) content.put(field, text(input, field, 10_000));
        if (title.isEmpty() || ((String) content.get("name")).isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a resume title and full name.");
        }
        boolean includePhoto = Boolean.TRUE.equals(input.get("includePhoto"));
        String photo = includePhoto ? text(input, "photo", 2_796_228) : "";
        if (!photo.isEmpty() && !PHOTO.matcher(photo).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a JPG or PNG photo under 2 MB.");
        }
        content.put("photo", photo);
        content.put("includePhoto", !photo.isEmpty());
        boolean generatedByAi = Boolean.TRUE.equals(input.get("generatedByAi"));
        String ai = generatedByAi ? "Y" : "N";
        var education = entries(input, "education", EDUCATION_FIELDS);
        var experience = entries(input, "experience", EXPERIENCE_FIELDS);
        var projects = entries(input, "projects", PROJECT_FIELDS);
        if (input.containsKey("education")) content.put("education", education);
        if (input.containsKey("experience")) content.put("experience", experience);
        if (input.containsKey("projects")) content.put("projects", projects);
        content.put("skillEntries", entries(input, "skillEntries", SKILL_FIELDS));
        boolean hasEvidence = projects.stream().anyMatch(entry -> hasText(entry, "name", "details"))
                || !input.containsKey("projects") && hasText(content, "project", "projectDescription")
                || hasText(content, "extraWork")
                || education.stream().anyMatch(entry -> hasText(entry, "qualification", "institution"))
                || experience.stream().anyMatch(entry -> hasText(entry, "jobTitle", "responsibilities"))
                || !input.containsKey("education") && hasText(content, "qualification", "institution")
                || !input.containsKey("experience") && hasText(content, "position", "description");
        String status = hasText(content, "email", "phone") && hasEvidence ? "READY" : "DRAFT";
        String serialized = json.writeValueAsString(content);
        if (id == null) {
            id = new BigInteger(120, RANDOM).toString();
            jdbc.update("""
                    INSERT INTO RESUME (ResumeID, Resume_Title, Resume_Content, Resume_Status, Generated_By_AI,
                                        Created_At, JOB_SEEKER_UserID)
                    VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
                    """, numericId(id), title, serialized, status, ai, owner);
        } else if (jdbc.update("""
                UPDATE RESUME SET Resume_Title = ?, Resume_Content = ?, Resume_Status = ?, Generated_By_AI = ?,
                                  Updated_At = CURRENT_TIMESTAMP
                WHERE JOB_SEEKER_UserID = ? AND ResumeID = ?
                """, title, serialized, status, ai, owner, numericId(id)) == 0) {
            return get(owner, id);
        }
        return response(content, id, title, status, generatedByAi);
    }

    public void delete(String owner, String id) {
        if (jdbc.update("DELETE FROM RESUME WHERE JOB_SEEKER_UserID = ? AND ResumeID = ?",
                owner, numericId(id)) == 0) {
            throw notFound();
        }
    }

    private static Map<String, Object> response(Map<String, Object> content, String id, String title, String status,
            boolean generatedByAi) {
        Map<String, Object> result = new LinkedHashMap<>(content);
        result.put("id", id);
        result.put("title", title);
        result.put("status", status);
        result.put("generatedByAi", generatedByAi);
        return result;
    }

    private static List<Map<String, String>> entries(Map<String, Object> input, String field, List<String> fields) {
        if (input.get(field) == null) return List.of();
        if (!(input.get(field) instanceof List<?> items)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid resume entries: " + field);
        }
        List<Map<String, String>> result = new ArrayList<>();
        for (Object item : items) {
            if (!(item instanceof Map<?, ?> entry)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid resume entry: " + field);
            }
            var values = new LinkedHashMap<String, String>();
            for (String key : fields) values.put(key, text(entry, key, 5_000));
            if (values.values().stream().anyMatch(value -> !value.isBlank())) {
                values.put("profileRecordId", text(entry, "profileRecordId", 39));
                result.add(values);
            }
        }
        return result;
    }

    private static boolean hasText(Map<String, ?> values, String... fields) {
        for (String field : fields) {
            if (!(values.get(field) instanceof String value) || value.isBlank()) return false;
        }
        return true;
    }

    private static String text(Map<?, ?> input, String field, int limit) {
        Object value = input.get(field);
        if (value == null) return "";
        if (value instanceof String text && text.length() <= limit) return text;
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or oversized resume field: " + field);
    }

    private static BigDecimal numericId(String id) {
        if (!id.matches("[0-9]{1,38}")) throw notFound();
        return new BigDecimal(id);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume not found.");
    }
}
