package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerProfile;
import com.skillbridge.backend.dto.ResumeImportData;
import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.time.LocalDate;
import java.time.Year;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
public class ResumeImportProfileService {
    private final JobSeekerProfileService profiles;
    private final JobSeekerProfileRepository repository;
    private final SkillService skills;

    public ResumeImportProfileService(JobSeekerProfileService profiles, JobSeekerProfileRepository repository,
                                      SkillService skills) {
        this.profiles = profiles;
        this.repository = repository;
        this.skills = skills;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> preview(String userId, ResumeImportData data) {
        return candidates(profiles.getProfile(userId), data);
    }

    @Transactional
    public Map<String, Object> apply(String userId, ResumeImportData data, List<String> approvedFields) {
        if (!repository.lockAccount(userId)) throw new IllegalArgumentException("Job Seeker account not found.");
        var current = profiles.getProfile(userId);
        var available = candidates(current, data);
        var approved = approvedFields == null ? Set.<String>of() : Set.copyOf(approvedFields);
        var extra = current.additionalProfile();
        var updatedExtra = new JobSeekerProfile.AdditionalProfile(extra.dateOfBirth(), extra.nationality(),
                extra.mailingAddress(), extra.educationLevel(), extra.graduationYear(), extra.profilePhotoPath(),
                approved.contains("linkedInUrl") ? (String) available.getOrDefault("linkedInUrl", extra.linkedInUrl()) : extra.linkedInUrl(),
                approved.contains("portfolioUrl") ? (String) available.getOrDefault("portfolioUrl", extra.portfolioUrl()) : extra.portfolioUrl(),
                extra.preferredLocation(), extra.preferredWorkMode(), extra.preferredEmploymentType(), extra.noticePeriodDays());
        var education = approved.contains("education") ? education(data) : List.<JobSeekerProfile.Education>of();
        var experience = approved.contains("experience") ? experience(data) : List.<JobSeekerProfile.Experience>of();
        // Recheck emptiness while holding the account lock.
        if (!current.education().isEmpty()) education = List.of();
        if (!current.experience().isEmpty()) experience = List.of();
        var updated = new JobSeekerProfile(current.name(),
                approved.contains("location") ? (String) available.getOrDefault("location", current.location()) : current.location(),
                current.interest(),
                approved.contains("summary") ? (String) available.getOrDefault("summary", current.summary()) : current.summary(),
                current.skills(), current.evidence(), current.employment(), current.visibility(),
                education, experience, null, null, null, null, null, null, updatedExtra, null);
        profiles.updateProfile(userId, updated);
        if (approved.contains("skills") && available.containsKey("skills")) {
            for (var skill : matchingSkills(data)) {
                if (repository.addSkill(userId, skill.id())) repository.updateSkillProficiency(userId, skill.id(), skill.level());
            }
        }
        return candidates(profiles.getProfile(userId), data);
    }

    private Map<String, Object> candidates(JobSeekerProfile current, ResumeImportData data) {
        if (data == null) throw new IllegalArgumentException("Resume data is required.");
        var result = new LinkedHashMap<String, Object>();
        add(result, "location", current.location(), data.location(), 500);
        add(result, "summary", current.summary(), data.objective(), 5000);
        var extra = current.additionalProfile();
        if (extra != null) {
            addUrl(result, "linkedInUrl", extra.linkedInUrl(), data.linkedInUrl());
            addUrl(result, "portfolioUrl", extra.portfolioUrl(), data.portfolioUrl());
        }
        var education = education(data);
        var experience = experience(data);
        var matching = matchingSkills(data);
        if (current.education().isEmpty() && !education.isEmpty()) result.put("education", education);
        if (current.experience().isEmpty() && !experience.isEmpty()) result.put("experience", experience);
        if (current.selectedSkills().isEmpty() && !matching.isEmpty()) result.put("skills", matching);
        return result;
    }

    private record MatchedSkill(String id, String name, String level) {}

    private List<MatchedSkill> matchingSkills(ResumeImportData data) {
        if (data.skills() == null || data.skills().isEmpty()) return List.of();
        var catalogue = skills.list(null, null);
        var result = new ArrayList<MatchedSkill>();
        for (var skill : data.skills().stream().filter(Objects::nonNull).limit(50).toList()) {
            String level = clean(skill.proficiency(), 20).toUpperCase(Locale.ROOT);
            if (!Set.of("BEGINNER", "INTERMEDIATE", "ADVANCED").contains(level)) continue;
            var matches = catalogue.stream().filter(s -> s.skillName().equalsIgnoreCase(clean(skill.name(), 200))).toList();
            if (matches.size() == 1 && result.stream().noneMatch(s -> s.id().equals(matches.get(0).skillId()))) {
                result.add(new MatchedSkill(matches.get(0).skillId(), matches.get(0).skillName(), level));
            }
        }
        return result;
    }

    private static List<JobSeekerProfile.Education> education(ResumeImportData data) {
        if (data.education() == null) return List.of();
        var result = new ArrayList<JobSeekerProfile.Education>();
        for (var entry : data.education().stream().filter(Objects::nonNull).limit(30).toList()) {
            String start = clean(entry.startDate(), 10);
            String end = clean(entry.endDate(), 10);
            if (clean(entry.institution(), 200).isEmpty() || !validPeriod(start, end)) continue;
            result.add(new JobSeekerProfile.Education(UUID.randomUUID().toString(), clean(entry.institution(), 200),
                    clean(entry.qualification(), 255), clean(entry.fieldOfStudy(), 200), start,
                    end.equalsIgnoreCase("Present") ? "" : end, clean(entry.result(), 500), clean(entry.location(), 500),
                    clean(entry.qualificationLevel(), 200), clean(entry.additionalDetails(), 5000),
                    current(end)));
        }
        return result;
    }

    private static List<JobSeekerProfile.Experience> experience(ResumeImportData data) {
        if (data.experience() == null) return List.of();
        var result = new ArrayList<JobSeekerProfile.Experience>();
        for (var entry : data.experience().stream().filter(Objects::nonNull).limit(30).toList()) {
            String start = clean(entry.startDate(), 10);
            String end = clean(entry.endDate(), 10);
            if (clean(entry.jobTitle(), 200).isEmpty() || !validPeriod(start, end)) continue;
            result.add(new JobSeekerProfile.Experience(UUID.randomUUID().toString(), clean(entry.jobTitle(), 200),
                    clean(entry.company(), 200), clean(entry.employmentType(), 200), clean(entry.location(), 200),
                    start, end.equalsIgnoreCase("Present") ? "" : end, clean(entry.responsibilities(), 5000),
                    current(end)));
        }
        return result;
    }

    private static boolean validPeriod(String start, String end) {
        try {
            LocalDate first = date(start);
            return end.isEmpty() || end.equalsIgnoreCase("Present") || !date(end).isBefore(first);
        } catch (RuntimeException ex) {
            return false;
        }
    }

    private static Boolean current(String end) {
        return end.isEmpty() ? null : end.equalsIgnoreCase("Present");
    }

    private static LocalDate date(String value) {
        if (value.matches("[1-9][0-9]{3}")) return Year.parse(value).atDay(1);
        if (value.matches("[1-9][0-9]{3}-[0-9]{2}")) return YearMonth.parse(value).atDay(1);
        return LocalDate.parse(value);
    }

    private static void add(Map<String, Object> result, String key, String current, String value, int max) {
        String candidate = clean(value, max);
        if (clean(current, max).isEmpty() && !candidate.isEmpty()) result.put(key, candidate);
    }

    private static void addUrl(Map<String, Object> result, String key, String current, String value) {
        String candidate = clean(value, 300);
        try {
            URI uri = URI.create(candidate);
            if (Set.of("http", "https").contains(uri.getScheme()) && uri.getHost() != null && clean(current, 300).isEmpty()) {
                result.put(key, candidate);
            }
        } catch (IllegalArgumentException | NullPointerException ignored) {
            // Ignore incomplete links from the document.
        }
    }

    private static String clean(String value, int max) {
        if (value == null) return "";
        String result = value.strip();
        return result.length() > max ? "" : result;
    }
}
