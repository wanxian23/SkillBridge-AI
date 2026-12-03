package com.skillbridge.backend.controller;

import com.skillbridge.backend.service.PasswordResetMail;
import com.skillbridge.backend.service.PasswordResetService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.Map;

@RestController
@RequestMapping("/api/users/password-reset")
public class PasswordResetController {
    private final PasswordResetService resets;
    private final PasswordResetMail mail;

    public PasswordResetController(PasswordResetService resets, PasswordResetMail mail) {
        this.resets = resets;
        this.mail = mail;
    }

    @PostMapping("/request")
    public ResponseEntity<Map<String, String>> request(@Valid @RequestBody PinRequest input) {
        if (!resets.isConfigured() || !mail.isConfigured()) return unavailable();
        resets.request(input.email());
        return reply(HttpStatus.ACCEPTED, "If the address has an eligible account, a reset PIN will be sent.");
    }

    @PostMapping("/confirm")
    public ResponseEntity<Map<String, String>> confirm(@Valid @RequestBody ResetRequest input) {
        if (!resets.isConfigured()) return unavailable();
        if (input.newPassword().getBytes(StandardCharsets.UTF_8).length > 72) {
            return reply(HttpStatus.BAD_REQUEST, "Password must not exceed 72 bytes.");
        }
        if (!resets.confirm(input.email(), input.pin(), input.newPassword())) {
            return reply(HttpStatus.BAD_REQUEST, "The PIN is incorrect or expired. Try again or request a new PIN.");
        }
        return reply(HttpStatus.OK, "Your password has been reset.");
    }

    private static ResponseEntity<Map<String, String>> unavailable() {
        return reply(HttpStatus.SERVICE_UNAVAILABLE, "Password reset is temporarily unavailable.");
    }

    private static ResponseEntity<Map<String, String>> reply(HttpStatus status, String message) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).body(Map.of("message", message));
    }

    public record PinRequest(@NotBlank @Email @Size(max = 100) String email) {}

    public record ResetRequest(
            @NotBlank @Email @Size(max = 100) String email,
            @NotBlank @Pattern(regexp = "[0-9]{6}") String pin,
            @NotBlank @Size(min = 8, max = 72) String newPassword) {}
}
