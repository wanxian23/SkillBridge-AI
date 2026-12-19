package com.skillbridge.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ResumePolishRequest(@NotBlank @Size(max = 200) String title, @Size(max = 2000) String skills,
        @NotNull @Size(min = 1, max = 100) List<@NotNull @Valid Field> fields) {
    public enum Section {
        OBJECTIVE, EDUCATION, EXPERIENCE, SKILL, PROJECT, CERTIFICATIONS, LANGUAGES, ACTIVITIES
    }

    public record Field(@NotBlank @Size(max = 12) String id, @NotNull Section section,
            @NotNull @Size(max = 5000) String text) {}

    public record Suggestion(String id, String text) {}
}
