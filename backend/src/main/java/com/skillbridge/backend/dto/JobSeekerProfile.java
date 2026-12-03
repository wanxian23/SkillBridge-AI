package com.skillbridge.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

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
        @NotNull List<@NotNull @Valid Experience> experience) {

    public record Education(
            @NotBlank @Size(max = 39) String id,
            @NotBlank @Size(max = 200) String institution,
            @Size(max = 255) String qualification,
            @Size(max = 200) String fieldOfStudy,
            @NotBlank @Size(max = 10) String startDate,
            @Size(max = 10) String endDate,
            @Size(max = 500) String result) {}

    public record Experience(
            @NotBlank @Size(max = 39) String id,
            @NotBlank @Size(max = 200) String jobTitle,
            @Size(max = 200) String company,
            @Size(max = 200) String employmentType,
            @Size(max = 200) String location,
            @NotBlank @Size(max = 10) String startDate,
            @Size(max = 10) String endDate,
            @Size(max = 5000) String responsibilities) {}
}
