package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.ResumeDraftRequest;
import com.skillbridge.backend.dto.ResumeDraftResponse;
import com.skillbridge.backend.exception.ResumeGenerationException;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ResumeDraftServiceTest {
    private final JsonMapper json = JsonMapper.builder().build();
    private final ResumeDraftRequest facts = new ResumeDraftRequest(
            "Junior Developer", "Java", "Built an API during an internship.", "");

    @Test
    void rejectsUnconfiguredApiBeforeMakingNetworkCalls() {
        var service = new ResumeDraftService("", "gemini-3.5-flash-lite", json);
        assertThrows(ResumeGenerationException.class, () -> service.generate(facts));
    }

    @Test
    void rejectsRequestsWithoutSupportingFacts() {
        var service = new ResumeDraftService("test-key", "gemini-3.5-flash-lite", json);
        var empty = new ResumeDraftRequest("Developer", "", "", "");
        assertThrows(IllegalArgumentException.class, () -> service.generate(empty));
    }

    @Test
    void readsStructuredDraftAndOmitsSectionsWithoutFacts() {
        var service = new ResumeDraftService("test-key", "gemini-3.5-flash-lite", json);
        String draft = json.writeValueAsString(Map.of(
                "objective", "Junior developer with Java skills.",
                "description", "Built an API during an internship.",
                "projectDescription", "An invented project."));
        String response = json.writeValueAsString(Map.of("candidates", List.of(
                Map.of("content", Map.of("parts", List.of(Map.of("text", draft)))))));

        var result = service.readDraft(response, facts);
        assertEquals("Junior developer with Java skills.", result.objective());
        assertEquals("Built an API during an internship.", result.description());
        assertEquals("", result.projectDescription());
    }

    @Test
    void rejectsEchoedInputAndAcceptsRewrittenDraft() {
        var service = new ResumeDraftService("test-key", "gemini-3.5-flash-lite", json);
        var echoed = new ResumeDraftResponse(facts.targetRole(), facts.experienceFacts(), "");
        var rewritten = new ResumeDraftResponse(
                "Junior developer with Java experience seeking to contribute to backend development.",
                "Developed an API as part of an internship.", "");

        assertFalse(service.isPolished(echoed, facts));
        assertTrue(service.isPolished(rewritten, facts));
    }
}
