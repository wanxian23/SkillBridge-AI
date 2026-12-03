package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerProfile;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import com.skillbridge.backend.repository.JobSeekerProfileRepository.Details;
import com.skillbridge.backend.repository.JobSeekerProfileRepository.ProfileDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.Year;
import java.time.YearMonth;
import java.util.Map;
import java.util.Objects;

@Service
public class JobSeekerProfileService {
    private static final Map<String, String> EMPLOYMENT_LABELS = Map.of(
            "EMPLOYED", "Employed",
            "SELF_EMPLOYED", "Self-employed",
            "NOT_EMPLOYED", "Not currently employed",
            "PREFER_NOT_TO_SAY", "Prefer not to say");
    private static final Map<String, String> VISIBILITY_LABELS = Map.of(
            "Y", "Visible to recruiters", "N", "Private");

    private final JobSeekerProfileRepository profiles;

    public JobSeekerProfileService(JobSeekerProfileRepository profiles) {
        this.profiles = profiles;
    }

    @Transactional(readOnly = true)
    public JobSeekerProfile getProfile(String userId) {
        return readProfile(userId);
    }

    @Transactional
    public JobSeekerProfile updateProfile(String userId, JobSeekerProfile profile) {
        if (!profiles.lockAccount(userId)) {
            throw new InvalidCredentialsException("Job Seeker account not found.");
        }
        String employment = text(profile.employment());
        profiles.saveDetails(userId, new Details(profile.name().strip(), text(profile.location()),
                text(profile.interest()), text(profile.summary()), text(profile.skills()), text(profile.evidence()),
                employment.isEmpty() ? null : optionCode(EMPLOYMENT_LABELS, employment, "employment status"),
                optionCode(VISIBILITY_LABELS, profile.visibility(), "profile visibility")));
        for (var entry : profile.education()) {
            ProfileDate start = parseDate(entry.startDate());
            ProfileDate end = parseEndDate(entry.endDate(), start);
            profiles.saveEducation(userId, entryId(entry.id()), entry, start, end);
        }
        for (var entry : profile.experience()) {
            ProfileDate start = parseDate(entry.startDate());
            ProfileDate end = parseEndDate(entry.endDate(), start);
            profiles.saveExperience(userId, entryId(entry.id()), entry, start, end);
        }
        return readProfile(userId);
    }

    private JobSeekerProfile readProfile(String userId) {
        Details details = profiles.getDetails(userId);
        return new JobSeekerProfile(details.name(), text(details.location()), text(details.interest()),
                text(details.summary()), text(details.skills()), text(details.evidence()),
                EMPLOYMENT_LABELS.getOrDefault(text(details.employment()), ""),
                VISIBILITY_LABELS.get(details.visibility()), profiles.listEducation(userId),
                profiles.listExperience(userId));
    }

    private static String text(String value) {
        return Objects.requireNonNullElse(value, "");
    }

    private static String optionCode(Map<String, String> labels, String value, String field) {
        return labels.entrySet().stream()
                .filter(option -> option.getValue().equals(value))
                .map(Map.Entry::getKey)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Select a valid " + field + "."));
    }

    private static BigDecimal entryId(String id) {
        if (id.matches("-?[0-9]{1,38}")) {
            return new BigDecimal(id);
        }
        if (id.matches("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}")) {
            // Use the same decimal key on retries. The existing primary key also includes the owner.
            return new BigDecimal(new BigInteger(id.replace("-", "").substring(1), 16));
        }
        throw new IllegalArgumentException("Invalid education or experience entry ID.");
    }

    private static ProfileDate parseDate(String value) {
        try {
            if (value.matches("[1-9][0-9]{3}")) {
                return new ProfileDate(Year.parse(value).atDay(1), "YEAR");
            }
            if (value.matches("[1-9][0-9]{3}-[0-9]{2}")) {
                return new ProfileDate(YearMonth.parse(value).atDay(1), "MONTH");
            }
            if (value.matches("[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}")) {
                return new ProfileDate(LocalDate.parse(value), "DAY");
            }
        } catch (DateTimeException ex) {
            throw new IllegalArgumentException("Enter a valid calendar date.", ex);
        }
        throw new IllegalArgumentException("Enter dates as YYYY, YYYY-MM, or YYYY-MM-DD.");
    }

    private static ProfileDate parseEndDate(String value, ProfileDate start) {
        if (value == null || value.isBlank()) {
            return new ProfileDate(null, null);
        }
        ProfileDate end = parseDate(value);
        // Existing date-order constraints compare the stored dates at the given precision.
        if (end.value().isBefore(start.value())) {
            throw new IllegalArgumentException("End date must be on or after the start date.");
        }
        return end;
    }
}
