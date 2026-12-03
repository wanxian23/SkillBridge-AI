package com.skillbridge.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CompanyVerificationSubmission(
        @NotNull @Valid RecruiterProfile profile,
        @NotBlank @Size(max = 120) String registrationEvidenceName,
        @NotBlank @Pattern(regexp = "^(application/pdf|image/png|image/jpeg)$") String registrationEvidenceType,
        @NotBlank @Size(max = 7_000_000) String registrationEvidenceData,
        @NotBlank @Size(max = 120) String authorityEvidenceName,
        @NotBlank @Pattern(regexp = "^(application/pdf|image/png|image/jpeg)$") String authorityEvidenceType,
        @NotBlank @Size(max = 7_000_000) String authorityEvidenceData,
        @AssertTrue boolean declarationConfirmed) {
}
