package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.AdminUserResponse;
import com.skillbridge.backend.dto.AdminUserStatusRequest;
import com.skillbridge.backend.entity.User;
import com.skillbridge.backend.exception.ResourceNotFoundException;
import com.skillbridge.backend.repository.UserRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class AdminUserService {

    private static final Set<String> TARGET_STATUSES = Set.of("ACTIVE", "SUSPENDED");

    private final UserRepository userRepository;

    public AdminUserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    // role: J, R or A. status: ACTIVE, UNDER_REVIEW, SUSPENDED or BANNED. q: name or email.
    @Transactional(readOnly = true)
    public List<AdminUserResponse> list(String role, String status, String q) {
        String text = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);

        return userRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt")).stream()
                .filter(user -> role == null || role.isBlank() || role.equals(user.getRole()))
                .filter(user -> status == null || status.isBlank()
                        || status.equals(user.getAccountStatus()))
                .filter(user -> text.isEmpty()
                        || user.getFullName().toLowerCase(Locale.ROOT).contains(text)
                        || user.getEmail().toLowerCase(Locale.ROOT).contains(text))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminUserResponse get(String userId) {
        return toResponse(find(userId));
    }

    @Transactional
    public AdminUserResponse changeStatus(String adminId, String userId,
                                          AdminUserStatusRequest request) {
        if (request == null || request.status() == null
                || !TARGET_STATUSES.contains(request.status())) {
            throw new IllegalArgumentException("Status must be ACTIVE or SUSPENDED.");
        }
        if (adminId.equals(userId)) {
            throw new IllegalArgumentException(
                    "You cannot change the status of your own account.");
        }

        User user = find(userId);
        String current = user.getAccountStatus();

        if ("A".equals(user.getRole())) {
            throw new IllegalArgumentException(
                    "Administrator accounts cannot be changed here.");
        }
        if ("BANNED".equals(current)) {
            throw new IllegalArgumentException("Banned accounts cannot be changed here.");
        }
        if (request.status().equals(current)) {
            throw new IllegalArgumentException("This account is already " + current + ".");
        }

        user.setAccountStatus(request.status());
        if ("SUSPENDED".equals(request.status())) {
            // End any signed-in session straight away.
            user.setLoginToken(null);
            user.setLoginTokenExpiry(null);
        } else {
            // The account was cleared, so the old review reason no longer applies.
            user.setReviewReason(null);
        }

        return toResponse(userRepository.saveAndFlush(user));
    }

    private User find(String userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }

    private AdminUserResponse toResponse(User user) {
        return new AdminUserResponse(
                user.getUserId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole(),
                user.getAccountStatus(),
                user.getReviewReason(),
                user.getCreatedAt());
    }
}
