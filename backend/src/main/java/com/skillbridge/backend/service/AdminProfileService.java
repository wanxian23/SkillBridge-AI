package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.AdminProfileResponse;
import com.skillbridge.backend.dto.AdminProfileUpdateRequest;
import com.skillbridge.backend.entity.User;
import com.skillbridge.backend.exception.DuplicateEmailException;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class AdminProfileService {

    private final UserRepository userRepository;

    public AdminProfileService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public AdminProfileResponse getProfile(String userId) {
        return toResponse(findAdmin(userId));
    }

    @Transactional
    public AdminProfileResponse updateProfile(String userId, AdminProfileUpdateRequest request) {
        validate(request);

        User admin = findAdmin(userId);
        String email = request.email().trim().toLowerCase(Locale.ROOT);

        // The email is the login identity, so it must stay unique across all users.
        userRepository.findByEmail(email)
                .filter(existing -> !existing.getUserId().equals(userId))
                .ifPresent(existing -> {
                    throw new DuplicateEmailException("Email is already registered.");
                });

        admin.setFullName(request.fullName().trim());
        admin.setEmail(email);
        if (request.phone() != null) {
            admin.setPhone(request.phone().trim());
        }

        return toResponse(userRepository.saveAndFlush(admin));
    }

    private User findAdmin(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new InvalidCredentialsException("User account not found."));

        if (!"A".equals(user.getRole())) {
            throw new InvalidCredentialsException("Administrator account required.");
        }
        return user;
    }

    private void validate(AdminProfileUpdateRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Profile details are required.");
        }

        if (request.fullName() == null
                || request.fullName().isBlank()
                || request.fullName().trim().length() > 100) {
            throw new IllegalArgumentException(
                    "Full name is required and must not exceed 100 characters.");
        }

        if (request.email() == null
                || request.email().trim().length() > 100
                || !request.email().trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalArgumentException("Please enter a valid email address.");
        }

        if (request.phone() != null
                && !request.phone().trim().matches("^[0-9]{10,11}$")) {
            throw new IllegalArgumentException("Phone number must contain 10 to 11 digits.");
        }
    }

    private AdminProfileResponse toResponse(User user) {
        return new AdminProfileResponse(
                user.getUserId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole(),
                user.getAccountStatus(),
                user.getCreatedAt());
    }
}
