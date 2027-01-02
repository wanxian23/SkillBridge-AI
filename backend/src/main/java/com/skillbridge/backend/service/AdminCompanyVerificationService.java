package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.AdminCompanyVerification.DecisionRequest;
import com.skillbridge.backend.dto.AdminCompanyVerification.MonthlyActivity;
import com.skillbridge.backend.dto.AdminCompanyVerification.Review;
import com.skillbridge.backend.dto.AdminCompanyVerification.Submission;
import com.skillbridge.backend.repository.AdminCompanyVerificationRepository;
import com.skillbridge.backend.repository.AdminCompanyVerificationRepository.Evidence;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@Service
public class AdminCompanyVerificationService {
    private static final Set<String> DECISIONS = Set.of("APPROVED", "REJECTED", "CHANGES_REQUESTED");
    private final AdminCompanyVerificationRepository submissions;
    private final NotificationService notifications;

    public AdminCompanyVerificationService(AdminCompanyVerificationRepository submissions,
                                           NotificationService notifications) {
        this.submissions = submissions;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<Submission> list() {
        return submissions.list();
    }

    @Transactional(readOnly = true)
    public List<MonthlyActivity> monthlyActivity() {
        return submissions.monthlyActivity();
    }

    @Transactional(readOnly = true)
    public Review review(String id) {
        return new Review(find(id), submissions.history(id));
    }

    @Transactional(readOnly = true)
    public Evidence evidence(String id, String kind) {
        boolean registration = switch (kind) {
            case "registration" -> true;
            case "authority" -> false;
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Evidence file not found.");
        };
        return submissions.evidence(id, registration)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Evidence file not found."));
    }

    @Transactional
    public Review decide(String id, String reviewer, DecisionRequest input) {
        if (input.status() == null || !DECISIONS.contains(input.status()) || input.submittedAt() == null) {
            throw new IllegalArgumentException("Choose a valid decision and include the submission timestamp.");
        }
        String reason = input.reason() == null ? "" : input.reason().strip();
        if (reason.length() > 5000 || (reason.isEmpty() && !"APPROVED".equals(input.status()))) {
            throw new IllegalArgumentException("Enter a reason of up to 5,000 characters for this decision.");
        }
        find(id);
        if (!submissions.decide(id, reviewer, input.status(), reason.isEmpty() ? null : reason, input.submittedAt())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This submission changed or is missing evidence required for approval. Reload the review before trying again.");
        }
        String title = switch (input.status()) {
            case "APPROVED" -> "Company Verification Approved";
            case "REJECTED" -> "Company Verification Rejected";
            default -> "Company Verification Needs Updates";
        };
        String message = switch (input.status()) {
            case "APPROVED" -> "Your company verification has been approved. You can now publish vacancies and review applicants.";
            case "REJECTED" -> "Your company verification was not approved. Review the Admin note below and update your submission before trying again.";
            default -> "The Admin team has requested updates to your company verification. Review the note below, make the requested changes, and resubmit.";
        };
        if (!reason.isEmpty()) message += "\n\nAdmin note: " + reason;
        notifications.notifyUser(submissions.recruiterId(id), title, message, "/hr/verification/1");
        return review(id);
    }

    private Submission find(String id) {
        return submissions.find(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Company submission not found."));
    }
}
