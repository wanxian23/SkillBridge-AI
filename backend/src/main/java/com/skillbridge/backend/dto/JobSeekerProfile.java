package com.skillbridge.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record JobSeekerProfile(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 500) String location,
        @Size(max = 2000) String interest,
        @Size(max = 5000) String summary,
        @Size(max = 2000) String skills,
        @Size(max = 5000) String evidence,
        String employment,
        @NotBlank String visibility,
        @NotNull List<@NotNull @Valid Education> education,
        @NotNull List<@NotNull @Valid Experience> experience,
        List<@NotBlank @Size(max = 39) String> removedEducationIds,
        List<@NotBlank @Size(max = 39) String> removedExperienceIds,
        List<@NotBlank @Size(max = 10) String> skillIds,
        List<SelectedSkill> selectedSkills,
        Map<@NotBlank @Size(max = 10) String, @NotNull @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED") String> skillProficiencies,
        @Size(max = 50) List<@NotNull @Valid NewSkill> newSkills,
        @Valid AdditionalProfile additionalProfile,
        @Size(max = 2796204) String photoData) {

    public record AdditionalProfile(
            @Past LocalDate dateOfBirth,
            @Size(max = 100) String nationality,
            @Size(max = 500) String mailingAddress,
            @Size(max = 100) String educationLevel,
            @Pattern(regexp = "[1-9][0-9]{3}") String graduationYear,
            @Size(max = 255) String profilePhotoPath,
            @Size(max = 300) String linkedInUrl,
            @Size(max = 300) String portfolioUrl,
            @Size(max = 500) String preferredLocation,
            @Size(max = 50) String preferredWorkMode,
            @Size(max = 50) String preferredEmploymentType,
            @Pattern(regexp = "[0-9]{1,38}") String noticePeriodDays) {}

    public record SelectedSkill(String skillId, String skillName, String proficiencyLevel) {}

    public record NewSkill(
            @NotBlank @Size(max = 200) String name,
            @NotNull @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED") String proficiency) {}

    public record Education(
            @NotBlank @Size(max = 39) String id,
            @NotBlank @Size(max = 200) String institution,
            @Size(max = 255) String qualification,
            @Size(max = 200) String fieldOfStudy,
            @NotBlank @Size(max = 10) String startDate,
            @Size(max = 10) String endDate,
            @Size(max = 500) String result,
            @Size(max = 500) String location,
            @Size(max = 200) String qualificationLevel,
            @Size(max = 5000) String additionalDetails,
            Boolean current) {}

    public record Experience(
            @NotBlank @Size(max = 39) String id,
            @NotBlank @Size(max = 200) String jobTitle,
            @Size(max = 200) String company,
            @Size(max = 200) String employmentType,
            @Size(max = 200) String location,
            @NotBlank @Size(max = 10) String startDate,
            @Size(max = 10) String endDate,
            @Size(max = 5000) String responsibilities,
            Boolean current) {}
}
