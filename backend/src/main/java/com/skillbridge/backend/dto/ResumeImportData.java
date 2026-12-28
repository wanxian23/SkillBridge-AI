package com.skillbridge.backend.dto;

import java.util.List;

public record ResumeImportData(
        String name, String location, String email, String phone, String objective,
        String linkedInUrl, String portfolioUrl, List<Education> education, List<Experience> experience,
        List<Skill> skills, List<Project> projects, String certifications, String languages, String activities) {
    public record Education(String qualification, String institution, String qualificationLevel,
            String fieldOfStudy, String startDate, String endDate, String result, String location,
            String additionalDetails) {}
    public record Experience(String jobTitle, String company, String employmentType, String location,
            String startDate, String endDate, String responsibilities) {}
    public record Skill(String name, String proficiency) {}
    public record Project(String name, String details) {}
}
