package com.skillbridge.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CompanyVerificationSubmission(
        @NotNull @Valid RecruiterProfile profile,
        @Size(max = 120) String registrationEvidenceName,
        @Pattern(regexp = "^(application/pdf|image/png|image/jpeg)$") String registrationEvidenceType,
        @Size(max = 7_000_000) String registrationEvidenceData,
        @Size(max = 120) String authorityEvidenceName,
        @Pattern(regexp = "^(application/pdf|image/png|image/jpeg)$") String authorityEvidenceType,
        @Size(max = 7_000_000) String authorityEvidenceData,
        boolean declarationConfirmed) {
}
