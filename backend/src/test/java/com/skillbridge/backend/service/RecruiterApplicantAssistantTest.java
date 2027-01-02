package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerVacancy.Match;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;

class RecruiterApplicantAssistantTest {
    @Test
    void sendsSubmittedSalaryRangeAndPeriodAsApplicationEvidence() {
        var applications = mock(RecruiterApplicationService.class);
        var gemini = mock(GeminiVacancyAdviceService.class);
        var json = JsonMapper.builder().build();
        var match = new Match(1, "PROVISIONAL", BigDecimal.ZERO, BigDecimal.ZERO, List.of(), List.of());
        var application = new RecruiterApplicationService.Application(
                "qa123test9", "1", "QA Analyst", "Test Applicant", "test@example.com", "1234567890", 24, "SUBMITTED",
                Instant.EPOCH, null, new BigDecimal("36000"), new BigDecimal("48000"), "YEAR",
                Map.of("objective", "Software testing", "email", "test@example.com"), BigDecimal.ZERO, "PROVISIONAL", match, false, false, false, false);
        when(applications.assistantContext("recruiter", "qa123test9")).thenReturn(
                new RecruiterApplicationService.AssistantContext(application, Map.of("preferredWorkMode", "Hybrid")));
        when(gemini.generateJson(anyString(), any(), anyMap())).thenAnswer(call -> {
            Map<?, ?> facts = call.getArgument(1);
            var salary = json.valueToTree(facts).path("applicationDetails").path("expectedSalary");
            assertEquals(36000, salary.path("min").asInt());
            assertEquals(48000, salary.path("max").asInt());
            assertEquals("YEAR", salary.path("period").asString());
            assertEquals("MYR", salary.path("currency").asString());
            assertEquals(24, json.valueToTree(facts).path("applicationDetails").path("age").asInt());
            assertEquals("Hybrid", json.valueToTree(facts).path("currentJobSeekerProfile").path("preferredWorkMode").asString());
            assertFalse(json.writeValueAsString(facts).contains("test@example.com"));
            return json.readTree("{\"answer\":\"MYR 36,000–48,000 per year\"}");
        });

        var assistant = new RecruiterApplicantAssistant(applications, gemini);
        assertEquals("MYR 36,000–48,000 per year",
                assistant.ask("recruiter", "qa123test9", "What salary did they request?", List.of()).answer());
    }

    @Test
    void sendsAlphanumericApplicationIdThroughOwnershipLookupBeforeCallingGemini() {
        var applications = mock(RecruiterApplicationService.class);
        var gemini = mock(GeminiVacancyAdviceService.class);
        var assistant = new RecruiterApplicantAssistant(applications, gemini);
        var missing = new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found.");
        when(applications.assistantContext("recruiter", "qa123test9")).thenThrow(missing);

        var error = assertThrows(ResponseStatusException.class,
                () -> assistant.ask("recruiter", "qa123test9", "Explain the match", List.of()));

        assertSame(missing, error);
        verifyNoInteractions(gemini);
    }
}
