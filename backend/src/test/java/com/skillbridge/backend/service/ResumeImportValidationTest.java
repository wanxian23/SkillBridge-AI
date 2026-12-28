package com.skillbridge.backend.service;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ResumeImportValidationTest {
    @Test
    void acceptsMatchingFileSignatures() {
        assertDoesNotThrow(() -> ResumeDraftService.validateResumeFile("%PDF-1.7".getBytes(StandardCharsets.US_ASCII),
                "application/pdf"));
        assertDoesNotThrow(() -> ResumeDraftService.validateResumeFile(new byte[] {(byte) 255, (byte) 216, (byte) 255},
                "image/jpeg"));
        assertDoesNotThrow(() -> ResumeDraftService.validateResumeFile(new byte[] {(byte) 137, 80, 78, 71, 13, 10, 26, 10},
                "image/png"));
    }

    @Test
    void rejectsMismatchedEmptyAndOversizedFiles() {
        assertThrows(IllegalArgumentException.class, () -> ResumeDraftService.validateResumeFile(
                "%PDF-1.7".getBytes(StandardCharsets.US_ASCII), "image/png"));
        assertThrows(IllegalArgumentException.class, () -> ResumeDraftService.validateResumeFile(new byte[0], "application/pdf"));
        assertThrows(IllegalArgumentException.class, () -> ResumeDraftService.validateResumeFile(
                new byte[5 * 1024 * 1024 + 1], "application/pdf"));
    }
}
