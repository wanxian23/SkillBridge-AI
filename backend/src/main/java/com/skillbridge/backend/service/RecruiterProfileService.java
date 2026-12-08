package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.CompanyVerificationResponse;
import com.skillbridge.backend.dto.CompanyVerificationSubmission;
import com.skillbridge.backend.dto.RecruiterProfile;
import com.skillbridge.backend.exception.DuplicateEmailException;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.repository.RecruiterProfileRepository;
import com.skillbridge.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class RecruiterProfileService {
    private final RecruiterProfileRepository profiles;
    private final UserRepository users;

    public RecruiterProfileService(RecruiterProfileRepository profiles, UserRepository users) {
        this.profiles = profiles;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public RecruiterProfile getProfile(String userId) {
        return profiles.getProfile(userId);
    }

    @Transactional
    public RecruiterProfile updateProfile(String userId, RecruiterProfile profile) {
        String email = profile.email().strip().toLowerCase(Locale.ROOT);
        users.findByEmail(email)
                .filter(existing -> !existing.getUserId().equals(userId))
                .ifPresent(existing -> {
                    throw new DuplicateEmailException("Email is already registered.");
                });

        RecruiterProfile normalized = new RecruiterProfile(
                profile.name(), email, profile.phone(), profile.companyDisplayName(),
                profile.registeredCompanyName(), profile.companyRegistrationNumber(),
                profile.companyWebsite(), profile.companyAddress(), profile.companyDescription(),
                profile.jobPosition());
        profiles.saveProfile(userId, normalized);
        return profiles.getProfile(userId);
    }

    @Transactional(readOnly = true)
    public CompanyVerificationResponse getVerification(String userId) {
        profiles.getProfile(userId);
        return profiles.getVerification(userId);
    }

    @Transactional
    public CompanyVerificationResponse submitVerification(
            String userId, CompanyVerificationSubmission submission) {
        if (!submission.declarationConfirmed()) {
            throw new IllegalArgumentException("Confirm the declaration before submitting your verification.");
        }
        RecruiterProfile profile = updateProfile(userId, submission.profile());
        if (profile.registeredCompanyName().isBlank()
                || profile.companyRegistrationNumber().isBlank()) {
            throw new IllegalArgumentException(
                    "Registered company name and registration number are required for verification.");
        }
        CompanyVerificationResponse existing = profiles.getVerification(userId);
        String status = existing.status();
        if ("PENDING".equals(status) || "APPROVED".equals(status)) {
            throw new IllegalArgumentException("Your company verification is already awaiting review or has been approved.");
        }

        byte[] registrationEvidence = evidenceBytes(submission.registrationEvidenceName(),
                submission.registrationEvidenceType(), submission.registrationEvidenceData(),
                existing.registrationEvidenceAttached(), "company registration evidence");
        byte[] authorityEvidence = evidenceBytes(submission.authorityEvidenceName(),
                submission.authorityEvidenceType(), submission.authorityEvidenceData(),
                existing.authorityEvidenceAttached(), "representative authorisation letter");
        profiles.saveVerification(userId, profile, submission, registrationEvidence, authorityEvidence);
        return profiles.getVerification(userId);
    }

    private static byte[] evidenceBytes(String name, String type, String encoded, boolean saved, String label) {
        if (saved && name == null && type == null && encoded == null) return null;
        if (name == null || name.isBlank() || type == null || encoded == null || encoded.isBlank()) {
            throw new IllegalArgumentException("Upload your " + label + ".");
        }
        byte[] bytes;
        try {
            bytes = java.util.Base64.getDecoder().decode(encoded);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Verification evidence must be valid Base64 data.");
        }
        if (bytes.length == 0 || bytes.length > 5 * 1024 * 1024) {
            throw new IllegalArgumentException("Each verification document must be non-empty and must not exceed 5 MB.");
        }
        return bytes;
    }
}
