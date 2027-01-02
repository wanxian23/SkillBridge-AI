package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.RecruiterProfile;
import com.skillbridge.backend.dto.RecruiterProfileChange.Decision;
import com.skillbridge.backend.dto.RecruiterProfileChange.Request;
import com.skillbridge.backend.dto.RecruiterProfileChange.Submission;
import com.skillbridge.backend.repository.RecruiterProfileChangeRepository;
import com.skillbridge.backend.repository.RecruiterProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Base64;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class CompanyProfileChangeService {
    private static final Set<String> DECISIONS = Set.of("APPROVED", "REJECTED", "CHANGES_REQUESTED");
    private final RecruiterProfileChangeRepository changes;
    private final RecruiterProfileRepository profiles;
    private final NotificationService notifications;

    public CompanyProfileChangeService(RecruiterProfileChangeRepository changes,
                                       RecruiterProfileRepository profiles,
                                       NotificationService notifications) {
        this.changes = changes;
        this.profiles = profiles;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public Request latest(String recruiterId) {
        profiles.getProfile(recruiterId);
        return changes.latest(recruiterId).orElse(null);
    }

    @Transactional
    public Request submit(String recruiterId, Submission input) {
        if (input == null || !input.declarationConfirmed()) {
            throw new IllegalArgumentException("Confirm the declaration before requesting profile changes.");
        }
        RecruiterProfile current = profiles.getProfile(recruiterId);
        String requestedPic = clean(input.companyRepresentative());
        String requestedAddress = clean(input.companyAddress());
        String currentRegisteredName = clean(current.registeredCompanyName());
        if (currentRegisteredName.isBlank()) {
            currentRegisteredName = clean(current.companyDisplayName());
        }
        String requestedRegisteredName = clean(input.registeredCompanyName());
        if (requestedPic.isBlank() || requestedAddress.isBlank()) {
            throw new IllegalArgumentException("Company representative and address are required.");
        }

        boolean picChanged = !current.name().strip().equals(requestedPic);
        boolean addressChanged = !current.companyAddress().strip().equals(requestedAddress);
        boolean ssmDocumentOnly = input.ssmDocumentOnly();
        if (ssmDocumentOnly && requestedRegisteredName.isBlank()) {
            throw new IllegalArgumentException("Enter the registered company name shown on the updated SSM document.");
        }
        boolean registeredNameChanged = !currentRegisteredName.equals(requestedRegisteredName);
        if (registeredNameChanged && !ssmDocumentOnly) {
            throw new IllegalArgumentException("A registered company name change must include an updated SSM document.");
        }
        if (ssmDocumentOnly && (picChanged || addressChanged)) {
            throw new IllegalArgumentException("Submit SSM document-only updates separately from address or PIC changes.");
        }
        if (!ssmDocumentOnly && !picChanged && !addressChanged) {
            throw new IllegalArgumentException("Change the company address or representative, or choose an SSM document-only update.");
        }
        if (!"APPROVED".equals(profiles.getVerification(recruiterId).status())) {
            throw new IllegalArgumentException("Only verified companies can request changes to verified details.");
        }

        byte[] registrationEvidence = evidence(input.registrationEvidenceName(), input.registrationEvidenceType(),
                input.registrationEvidenceData(), addressChanged || ssmDocumentOnly,
                "current SSM company profile or address evidence");
        byte[] authorityEvidence = evidence(input.authorityEvidenceName(), input.authorityEvidenceType(),
                input.authorityEvidenceData(), picChanged, "letter authorising the new company representative");

        changes.lockRecruiter(recruiterId);
        if (changes.hasPending(recruiterId)) {
            throw new IllegalArgumentException("A company profile change request is already awaiting review.");
        }

        String requestId = "PC" + UUID.randomUUID().toString().replace("-", "")
                .substring(0, 8).toUpperCase(Locale.ROOT);
        int inserted = changes.submit(
                requestId,
                recruiterId,
                current.name(),
                requestedPic,
                current.companyAddress(),
                requestedAddress,
                currentRegisteredName,
                requestedRegisteredName.isBlank() ? currentRegisteredName : requestedRegisteredName,
                input,
                registrationEvidence,
                authorityEvidence);
        if (inserted == 0) {
            throw new IllegalArgumentException("The company must have an approved verification before requesting profile changes.");
        }
        Request request = changes.find(requestId).orElseThrow(() -> new IllegalArgumentException(
                "The company must have an approved verification before requesting profile changes."));
        notifications.notifyRole("A", "Company profile change submitted",
                request.companyName() + " submitted a company profile change request (reference " + request.id()
                        + "). Review the requested changes and supporting documents.",
                "/admin/company-profile-changes");
        return request;
    }

    @Transactional(readOnly = true)
    public java.util.List<Request> list() {
        return changes.list();
    }

    @Transactional(readOnly = true)
    public Request get(String id) {
        return changes.find(id).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Company profile change request not found."));
    }

    @Transactional(readOnly = true)
    public RecruiterProfileChangeRepository.Evidence evidence(String id, String kind) {
        get(id);
        return changes.evidence(id, kind).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Evidence file not found."));
    }

    @Transactional
    public Request decide(String id, String reviewer, Decision decision) {
        if (decision == null || decision.status() == null || !DECISIONS.contains(decision.status())) {
            throw new IllegalArgumentException("Choose a valid decision.");
        }
        String reason = clean(decision.reason());
        if (reason.length() > 5000 || (!"APPROVED".equals(decision.status()) && reason.isBlank())) {
            throw new IllegalArgumentException("Enter a reason of up to 5,000 characters for this decision.");
        }
        get(id);
        if (!changes.decide(id, reviewer, decision.status(), reason.isBlank() ? null : reason)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This request is no longer pending or is missing evidence required for approval.");
        }
        Request updated = get(id);
        String title = switch (updated.status()) {
            case "APPROVED" -> "Company Profile Changes Approved";
            case "REJECTED" -> "Company Profile Changes Rejected";
            default -> "Company Profile Changes Need Updates";
        };
        String message = switch (updated.status()) {
            case "APPROVED" -> "Your company profile change request (reference " + updated.id()
                    + ") has been approved. The verified company details have been updated.";
            case "REJECTED" -> "Your company profile change request (reference " + updated.id()
                    + ") was not approved. Review the Admin note below for details.";
            default -> "The Admin team has requested updates to your company profile change request (reference "
                    + updated.id() + "). Review the note below and submit the requested changes.";
        };
        if (updated.reason() != null && !updated.reason().isBlank()) {
            message += "\n\nAdmin note: " + updated.reason();
        }
        notifications.notifyUser(changes.recruiterId(id), title, message, "/hr/company");
        return updated;
    }

    private static byte[] evidence(String name, String type, String encoded, boolean required, String label) {
        boolean supplied = name != null || type != null || encoded != null;
        if (!supplied && !required) return null;
        if (name == null || name.isBlank() || type == null || encoded == null || encoded.isBlank()) {
            throw new IllegalArgumentException("Upload your " + label + ".");
        }
        String normalizedType = type.toLowerCase(Locale.ROOT);
        if (!Set.of("application/pdf", "image/jpeg", "image/png").contains(normalizedType)) {
            throw new IllegalArgumentException("Evidence must be a PDF, JPG, or PNG file.");
        }
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(encoded);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Evidence must be valid Base64 data.");
        }
        if (bytes.length == 0 || bytes.length > 5 * 1024 * 1024) {
            throw new IllegalArgumentException("Each evidence file must be non-empty and no larger than 5 MB.");
        }
        return bytes;
    }

    private static String clean(String value) {
        return value == null ? "" : value.strip();
    }
}
