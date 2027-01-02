package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.CompanyVerificationResponse;
import com.skillbridge.backend.dto.CompanyVerificationSubmission;
import com.skillbridge.backend.dto.RecruiterProfile;
import com.skillbridge.backend.exception.DuplicateEmailException;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.repository.RecruiterProfileRepository;
import com.skillbridge.backend.repository.RecruiterProfileRepository.VerificationEvidence;
import com.skillbridge.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;

@Service
public class RecruiterProfileService {
    private final RecruiterProfileRepository profiles;
    private final UserRepository users;
    private final NotificationService notifications;

    public RecruiterProfileService(RecruiterProfileRepository profiles, UserRepository users,
                                   NotificationService notifications) {
        this.profiles = profiles;
        this.users = users;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public RecruiterProfile getProfile(String userId) {
        return profiles.getProfile(userId);
    }

    @Transactional
    public RecruiterProfile updateProfile(String userId, RecruiterProfile profile) {
        String email = profile.email().strip().toLowerCase(Locale.ROOT);
        assertEmailAvailable(userId, email);
        RecruiterProfile current = profiles.getProfile(userId);
        String verificationStatus = profiles.getVerification(userId).status();
        RecruiterProfile normalized = normalize(profile, email);
        if ("NOT_SUBMITTED".equals(verificationStatus) || "CHANGES_REQUESTED".equals(verificationStatus)
                || "REJECTED".equals(verificationStatus)) {
            profiles.saveProfile(userId, normalized);
            return profiles.getProfile(userId);
        }
        if (!current.name().strip().equals(profile.name().strip())
                || !current.companyAddress().strip().equals(profile.companyAddress().strip())) {
            throw new IllegalArgumentException(
                    "Changes to the company representative or address must be submitted for Admin review.");
        }
        profiles.savePublicProfile(userId, normalized);
        return profiles.getProfile(userId);
    }

    @Transactional(readOnly = true)
    public CompanyVerificationResponse getVerification(String userId) {
        profiles.getProfile(userId);
        return profiles.getVerification(userId);
    }

    @Transactional(readOnly = true)
    public VerificationEvidence getVerificationEvidence(String userId, String kind) {
        boolean registration = switch (kind) {
            case "registration" -> true;
            case "authority" -> false;
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found.");
        };
        return profiles.findVerificationEvidence(userId, registration)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found."));
    }

    @Transactional
    public CompanyVerificationResponse submitVerification(
            String userId, CompanyVerificationSubmission submission) {
        if (!submission.declarationConfirmed()) {
            throw new IllegalArgumentException("Confirm the declaration before submitting your verification.");
        }
        String email = submission.profile().email().strip().toLowerCase(Locale.ROOT);
        assertEmailAvailable(userId, email);
        RecruiterProfile profile = normalize(submission.profile(), email);
        profiles.saveProfile(userId, profile);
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
        notifications.notifyRole("A", "Company verification submitted",
                profile.companyDisplayName() + " submitted company verification documents. Review the company details and supporting documents.",
                "/admin/companies/submissions?view=PENDING");
        notifications.notifyUser(userId, "Company Verification Submitted",
                "Your company verification request has been submitted and is awaiting Admin review. We’ll notify you when a decision is made.",
                "/hr/verification/1");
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

    private void assertEmailAvailable(String userId, String email) {
        users.findByEmail(email)
                .filter(existing -> !existing.getUserId().equals(userId))
                .ifPresent(existing -> {
                    throw new DuplicateEmailException("Email is already registered.");
                });
    }

    private static RecruiterProfile normalize(RecruiterProfile profile, String email) {
        return new RecruiterProfile(
                profile.name().strip(), email, profile.phone().strip(), profile.companyDisplayName().strip(),
                profile.registeredCompanyName(), profile.companyRegistrationNumber(),
                profile.companyWebsite(), profile.companyAddress().strip(), profile.companyDescription().strip(),
                profile.jobPosition().strip());
    }
}
