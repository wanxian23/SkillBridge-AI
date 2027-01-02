package com.skillbridge.backend.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MockInterviewServiceTest {
    private static final String RESPONSE = """
            {
              "overallScore": 99,
              "summary": "Good examples.",
              "criteria": [
                {"name": "Technical knowledge", "score": 80, "explanation": "Explained the concept."},
                {"name": "Communication", "score": 70, "explanation": "Clear wording."},
                {"name": "Answer relevance", "score": 90, "explanation": "Addressed the question."},
                {"name": "Structured response", "score": 61, "explanation": "Included an example."}
              ],
              "strengths": ["Good examples"],
              "improvements": ["Add a conclusion"],
              "nextPractice": "Practise giving a shorter answer."
            }
            """;

    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void overallScoreIsTheExactAverageOfTheFourCriteria() {
        assertEquals(75.25, MockInterviewService.parseFeedback(json.readTree(RESPONSE)).overallScore());
    }

    @Test
    void duplicateCriterionCannotReplaceAnotherCriterion() {
        String duplicate = RESPONSE.replace("Structured response", "Communication");
        assertThrows(ResponseStatusException.class, () -> MockInterviewService.parseFeedback(json.readTree(duplicate)));
    }
}
