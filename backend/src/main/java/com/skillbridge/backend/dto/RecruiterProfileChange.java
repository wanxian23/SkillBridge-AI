package com.skillbridge.backend.dto;

import java.time.LocalDateTime;

public final class RecruiterProfileChange {
    private RecruiterProfileChange() {}

    public record Submission(
            String companyRepresentative,
            String companyAddress,
            String registeredCompanyName,
            String registrationEvidenceName,
            String registrationEvidenceType,
            String registrationEvidenceData,
            String authorityEvidenceName,
            String authorityEvidenceType,
            String authorityEvidenceData,
            boolean ssmDocumentOnly,
            boolean declarationConfirmed) {}

    public record Request(
            String id,
            String requestType,
            String status,
            LocalDateTime submittedAt,
            LocalDateTime reviewedAt,
            String reason,
            String companyName,
            String registrationNumber,
            String currentRepresentative,
            String requestedRepresentative,
            String currentAddress,
            String requestedAddress,
            String currentRegisteredCompanyName,
            String requestedRegisteredCompanyName,
            String registrationEvidenceName,
            String authorityEvidenceName,
            boolean declarationConfirmed) {}

    public record Decision(String status, String reason) {}
}
