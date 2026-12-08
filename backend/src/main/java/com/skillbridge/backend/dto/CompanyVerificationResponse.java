package com.skillbridge.backend.dto;

import java.time.LocalDateTime;

public record CompanyVerificationResponse(
        String status,
        String reference,
        LocalDateTime submittedAt,
        LocalDateTime reviewedAt,
        String decisionReason,
        boolean registrationEvidenceAttached,
        String registrationEvidenceName,
        boolean authorityEvidenceAttached,
        String authorityEvidenceName,
        boolean declarationConfirmed,
        SubmittedProfile submittedProfile) {

    public record SubmittedProfile(
            String registeredCompanyName, String companyRegistrationNumber, String companyAddress,
            String companyWebsite, String name, String jobPosition, String email, String phone) {}
}
