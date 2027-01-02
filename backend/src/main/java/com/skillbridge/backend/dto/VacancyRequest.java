package com.skillbridge.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record VacancyRequest(
        String title,
        String category,
        String description,
        String location,
        String employmentType,
        BigDecimal salaryMin,
        BigDecimal salaryMax,
        String qualificationRequirement,
        String experienceType,
        String experienceRequirement,
        String careerLevel,
        Integer minimumExperienceMonths,
        boolean acceptsInternshipExperience,
        String minimumQualificationLevel,
        String acceptedFields,
        boolean acceptsEquivalentQualification,
        boolean acceptsProjectEvidence,
        LocalDate closingDate,
        String status,
        List<RequiredSkill> skills,
        boolean aiAssistLowMatch,
        Integer resultResponseDays,
        String noUpdateOutcome) {

    public record RequiredSkill(String name, String proficiency, boolean mandatory) {}
}
