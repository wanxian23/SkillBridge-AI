package com.skillbridge.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record JobSeekerVacancy(
        String id, String title, String company, String category, String location,
        String employmentType, String careerLevel, BigDecimal salaryMin, BigDecimal salaryMax,
        LocalDate closingDate, String experienceType, String minimumQualificationLevel,
        boolean aiAssistLowMatch, Integer resultResponseDays, String noUpdateOutcome) {

    public record BrowseResult(JobSeekerVacancy vacancy, List<String> skillNames, BigDecimal score,
                               String matchStatus, String vacancyStatus) {}

    public record SavedAnalysis(String analysisId, Detail detail) {}

    public record Detail(JobSeekerVacancy vacancy, String description, String qualificationRequirement,
                         String minimumQualificationLevel, String acceptedFields, boolean acceptsEquivalentQualification,
                         String experienceType, String experienceRequirement, Integer minimumExperienceMonths,
                         boolean acceptsInternshipExperience, boolean acceptsProjectEvidence, Match match,
                         boolean openForApplications, String vacancyStatus) {
        public Detail(JobSeekerVacancy vacancy, String description, String qualificationRequirement,
                      String minimumQualificationLevel, String acceptedFields, boolean acceptsEquivalentQualification,
                      String experienceType, String experienceRequirement, Integer minimumExperienceMonths,
                      boolean acceptsInternshipExperience, boolean acceptsProjectEvidence, Match match) {
            this(vacancy, description, qualificationRequirement, minimumQualificationLevel, acceptedFields,
                    acceptsEquivalentQualification, experienceType, experienceRequirement, minimumExperienceMonths,
                    acceptsInternshipExperience, acceptsProjectEvidence, match, true, "PUBLISHED");
        }
    }

    public record Match(int scoringVersion, String status, BigDecimal score, BigDecimal possibleUpperBound,
                        List<Category> categories, List<Skill> skills) {}

    public record Category(String name, int weight, BigDecimal earnedPoints, BigDecimal possiblePoints,
                           String status, String explanation, List<RequirementCheck> checks,
                           EducationEvidence educationEvidence) {}

    public record RequirementCheck(String label, String required, String recorded, String status) {}

    public record EducationEvidence(String qualification, String qualificationLevel, String fieldOfStudy,
                                    String institution, String endDate, String status) {}

    public record Skill(String skillId, String name, String requiredProficiency, String currentProficiency,
                        boolean mandatory, String status) {}
}
