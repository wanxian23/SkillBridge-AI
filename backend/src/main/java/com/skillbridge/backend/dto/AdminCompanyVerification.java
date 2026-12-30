package com.skillbridge.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class AdminCompanyVerification {
    private AdminCompanyVerification() {}

    public record Submission(
            String id, String status, LocalDateTime submittedAt, LocalDateTime reviewedAt,
            String reason, String companyName, String registration, String address, String website,
            String recruiter, String recruiterTitle, String email, String phone,
            String registrationEvidenceName, String authorityEvidenceName, boolean declarationConfirmed) {}

    public record Decision(long id, String status, LocalDateTime reviewedAt, String reviewer, String reason) {}

    public record MonthlyActivity(String month, long submissions, long decisions) {}

    public record Review(Submission submission, List<Decision> history) {}

    public record DecisionRequest(String status, String reason, LocalDateTime submittedAt) {}
}
