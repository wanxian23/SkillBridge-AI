package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.VacancyRequest;
import com.skillbridge.backend.dto.VacancyResponse;
import com.skillbridge.backend.repository.RecruiterVacancyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class RecruiterVacancyService {
    private static final Set<String> EXPERIENCE_TYPES = Set.of("UNSPECIFIED", "NONE", "PREFERRED", "REQUIRED");
    private final RecruiterVacancyRepository vacancies;

    public RecruiterVacancyService(RecruiterVacancyRepository vacancies) {
        this.vacancies = vacancies;
    }

    @Transactional(readOnly = true)
    public List<VacancyResponse> list(String recruiterId) {
        requireApprovedCompany(recruiterId);
        return vacancies.list(recruiterId);
    }

    @Transactional(readOnly = true)
    public VacancyResponse get(String recruiterId, String id) {
        requireApprovedCompany(recruiterId);
        return find(recruiterId, parseId(id));
    }

    @Transactional
    public VacancyResponse create(String recruiterId, VacancyRequest request) {
        requireApprovedCompany(recruiterId);
        validate(request);
        String status = normalizeStatus(request.status());
        BigDecimal id = vacancies.insert(recruiterId, request, status);
        return find(recruiterId, id);
    }

    @Transactional
    public VacancyResponse update(String recruiterId, String id, VacancyRequest request) {
        requireApprovedCompany(recruiterId);
        validate(request);
        BigDecimal jobId = parseId(id);
        find(recruiterId, jobId);
        vacancies.update(recruiterId, jobId, request, normalizeStatus(request.status()));
        return find(recruiterId, jobId);
    }

    @Transactional
    public void delete(String recruiterId, String id) {
        requireApprovedCompany(recruiterId);
        BigDecimal jobId = parseId(id);
        VacancyResponse vacancy = find(recruiterId, jobId);
        if (vacancy.applicationCount() > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This vacancy has applications and cannot be deleted.");
        }
        if (!vacancies.deleteWithoutApplications(recruiterId, jobId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "The vacancy could not be deleted. Refresh the list and try again.");
        }
    }

    private void validate(VacancyRequest input) {
        if (input == null) throw new IllegalArgumentException("Vacancy details are required.");
        boolean publishing = "PUBLISHED".equals(normalizeStatus(input.status()));
        if (publishing) {
            required(input.title(), "Job title", 200);
            required(input.category(), "Job category", 100);
            required(input.description(), "Job description", 20000);
            required(input.location(), "Location", 255);
            required(input.employmentType(), "Employment type", 200);
            required(input.careerLevel(), "Career level", 200);
            required(input.minimumQualificationLevel(), "Minimum qualification level", 200);
            required(input.acceptedFields(), "Accepted fields", 20000);
            required(input.qualificationRequirement(), "Qualification requirement", 20000);
        }
        withinLimit(input.title(), "Job title", 200);
        withinLimit(input.category(), "Job category", 100);
        withinLimit(input.description(), "Job description", 20000);
        withinLimit(input.location(), "Location", 255);
        withinLimit(input.employmentType(), "Employment type", 200);
        withinLimit(input.careerLevel(), "Career level", 200);
        withinLimit(input.minimumQualificationLevel(), "Minimum qualification level", 200);
        withinLimit(input.acceptedFields(), "Accepted fields", 20000);
        if (input.salaryMin() == null || input.salaryMax() == null
                || input.salaryMin().compareTo(BigDecimal.ZERO) < 0
                || input.salaryMax().compareTo(input.salaryMin()) < 0) {
            throw new IllegalArgumentException("Enter a valid salary range.");
        }
        if (input.closingDate() == null) throw new IllegalArgumentException("Choose a closing date.");
        if (input.closingDate().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Closing date must be today or later.");
        }
        if (input.resultResponseDays() != null && (input.resultResponseDays() < 1 || input.resultResponseDays() > 90)) {
            throw new IllegalArgumentException("Result update timeframe must be between 1 and 90 days.");
        }
        if (publishing && input.resultResponseDays() == null) {
            throw new IllegalArgumentException("Choose how many days applicants should expect to wait for an update.");
        }
        if (input.noUpdateOutcome() != null && !Set.of("NOT_SELECTED", "STILL_IN_REVIEW").contains(input.noUpdateOutcome())) {
            throw new IllegalArgumentException("Choose what applicants should understand if no update arrives by the stated timeframe.");
        }
        String experienceType = normalizeExperience(input.experienceType());
        if (!EXPERIENCE_TYPES.contains(experienceType)) {
            throw new IllegalArgumentException("Choose a valid experience policy.");
        }
        if (("PREFERRED".equals(experienceType) || "REQUIRED".equals(experienceType))
                && (input.minimumExperienceMonths() == null || input.minimumExperienceMonths() < 1)) {
            throw new IllegalArgumentException("Enter the minimum relevant experience in months.");
        }
        if (input.qualificationRequirement() != null && input.qualificationRequirement().length() > 20000) {
            throw new IllegalArgumentException("Qualification requirement is too long.");
        }
        List<VacancyRequest.RequiredSkill> skills = input.skills() == null ? List.of() : input.skills();
        if (skills.size() > 30) throw new IllegalArgumentException("A vacancy can list up to 30 skills.");
        Set<String> uniqueSkills = new HashSet<>();
        for (VacancyRequest.RequiredSkill skill : skills) {
            if (skill == null || skill.name() == null || skill.name().isBlank() || skill.name().length() > 200) {
                throw new IllegalArgumentException("Each required skill needs a name of up to 200 characters.");
            }
            if (!uniqueSkills.add(skill.name().strip().toLowerCase())) {
                throw new IllegalArgumentException("Remove duplicate required skills.");
            }
        }
        if (publishing && skills.isEmpty()) {
            throw new IllegalArgumentException("Add at least one required skill before publishing.");
        }
    }

    private void requireApprovedCompany(String recruiterId) {
        if (!vacancies.isCompanyApproved(recruiterId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Company verification must be approved before managing vacancies.");
        }
    }

    private VacancyResponse find(String recruiterId, BigDecimal id) {
        VacancyResponse vacancy = vacancies.find(recruiterId, id);
        if (vacancy == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Vacancy not found.");
        return vacancy;
    }

    private static BigDecimal parseId(String value) {
        try {
            BigDecimal id = new BigDecimal(value);
            if (id.signum() <= 0) throw new NumberFormatException();
            return id;
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Vacancy not found.");
        }
    }

    private static String normalizeStatus(String status) {
        if (status == null) return "DRAFT";
        return switch (status.strip().toUpperCase()) {
            case "PUBLISHED" -> "PUBLISHED";
            case "DRAFT" -> "DRAFT";
            default -> throw new IllegalArgumentException("Choose Draft or Published.");
        };
    }

    private static String normalizeExperience(String type) {
        if (type == null) return "UNSPECIFIED";
        return switch (type.strip().toUpperCase()) {
            case "NOT REQUIRED", "NONE" -> "NONE";
            case "PREFERRED" -> "PREFERRED";
            case "REQUIRED" -> "REQUIRED";
            case "UNSPECIFIED" -> "UNSPECIFIED";
            default -> type.strip().toUpperCase();
        };
    }

    private static void required(String value, String label, int maxLength) {
        if (value == null || value.isBlank() || value.strip().length() > maxLength) {
            throw new IllegalArgumentException(label + " is required and must not exceed " + maxLength + " characters.");
        }
    }

    private static void withinLimit(String value, String label, int maxLength) {
        if (value != null && value.strip().length() > maxLength) {
            throw new IllegalArgumentException(label + " must not exceed " + maxLength + " characters.");
        }
    }
}
