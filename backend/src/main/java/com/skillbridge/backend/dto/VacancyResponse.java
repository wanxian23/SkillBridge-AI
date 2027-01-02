package com.skillbridge.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record VacancyResponse(
        String id,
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
        int applicationCount,
        List<VacancyRequest.RequiredSkill> skills,
        boolean aiAssistLowMatch,
        Integer resultResponseDays,
        String noUpdateOutcome) {}
