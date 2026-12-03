package com.skillbridge.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RecruiterProfile(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Email @Size(max = 100) String email,
        @NotBlank @Pattern(regexp = "^[0-9]{10,11}$") String phone,
        @NotBlank @Size(max = 255) String companyDisplayName,
        @Size(max = 255) String registeredCompanyName,
        @Size(max = 255) String companyRegistrationNumber,
        @Size(max = 500) String companyWebsite,
        @NotBlank @Size(max = 255) String companyAddress,
        @NotNull @Size(max = 5000) String companyDescription,
        @NotBlank @Size(max = 200) String jobPosition) {
}
