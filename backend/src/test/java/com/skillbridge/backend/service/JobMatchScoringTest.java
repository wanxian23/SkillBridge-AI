package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerProfile.Education;
import com.skillbridge.backend.dto.JobSeekerProfile.Experience;
import com.skillbridge.backend.dto.JobSeekerVacancy.Detail;
import com.skillbridge.backend.dto.JobSeekerVacancy.Skill;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class JobMatchScoringTest {
    private final LocalDate today = LocalDate.of(2026, 12, 15);

    @Test
    void documentsTheShowcaseExampleWithAnUnknownOptionalSkill() {
        var vacancy = new Detail(null, "", "", "DEGREE", "Computing or IT", false,
                "NONE", "", null, false, false, null);
        var education = new Education("1", "University", "BSc", "Computing", "2020", "2024", "",
                "", "Bachelor’s degree", "", false);
        var skills = List.of(new Skill("1", "Software Testing", "INTERMEDIATE", "INTERMEDIATE", true, null),
                new Skill("2", "Git", "BEGINNER", null, false, null));

        var match = JobMatchScoring.score(vacancy, skills, List.of(education), List.of(), today);

        assertEquals("PROVISIONAL", match.status());
        assertEquals(2, match.scoringVersion());
        assertEquals(50, match.categories().get(0).weight());
        assertEquals(new BigDecimal("33.33333333"), match.categories().get(0).earnedPoints());
        assertEquals(new BigDecimal("77.78"), match.score());
        assertEquals(new BigDecimal("100.00"), match.possibleUpperBound());
        assertEquals("UNKNOWN", match.skills().get(1).status());
        var educationChecks = match.categories().get(1).checks();
        assertEquals("MET", educationChecks.get(0).status());
        assertEquals("Computing", educationChecks.get(1).recorded());
    }

    @Test
    void keepsBelowRequirementSeparateFromUnknownEvidence() {
        var vacancy = new Detail(null, "", "", "NONE", "", false,
                "NONE", "", null, false, false, null);
        var skills = List.of(new Skill("1", "Software Testing", "INTERMEDIATE", "BEGINNER", true, null));

        var match = JobMatchScoring.score(vacancy, skills, List.of(), List.of(), today);

        assertEquals("COMPLETE", match.status());
        assertEquals(new BigDecimal("0.00"), match.score());
        assertNull(match.possibleUpperBound());
        assertEquals("BELOW_REQUIRED", match.skills().get(0).status());
    }

    @Test
    void excludesInternshipsAndDoesNotDoubleCountOverlappingEmployment() {
        var vacancy = new Detail(null, "", "", "NONE", "", false,
                "REQUIRED", "", 12, false, false, null);
        var entries = List.of(
                experience("1", "Full-time", "2025-01-01", "2025-07-01"),
                experience("2", "Part-time", "2025-04-01", "2025-10-01"),
                experience("3", "Internship", "2025-10-01", "2026-04-01"));

        var match = JobMatchScoring.score(vacancy, List.of(), List.of(), entries, today);

        assertEquals("COMPLETE", match.status());
        assertEquals(new BigDecimal("0.00"), match.score());
        assertEquals("The profile documents 9 of 12 months. Review role relevance separately.",
                match.categories().get(2).explanation());
        var duration = match.categories().get(2).checks().get(0);
        assertEquals("NOT_MET", duration.status());
        assertEquals("9 months", duration.recorded());
        assertEquals("12 months", duration.required());
    }

    @Test
    void awardsTwentyFivePointsForMeetingTheExperienceRequirement() {
        var vacancy = new Detail(null, "", "", "NONE", "", false,
                "REQUIRED", "", 12, false, false, null);
        var match = JobMatchScoring.score(vacancy, List.of(), List.of(),
                List.of(experience("1", "Full-time", "2024-01-01", "2025-01-01")), today);

        assertEquals(25, match.categories().get(2).weight());
        assertEquals(new BigDecimal("25"), match.categories().get(2).earnedPoints());
        assertEquals(new BigDecimal("100.00"), match.score());
    }

    @Test
    void showsWhichEducationCriterionWasMetWhenTheCategoryEarnsNoPoints() {
        var vacancy = new Detail(null, "", "", "DEGREE", "Computing", false,
                "NONE", "", null, false, false, null);
        var education = new Education("1", "University", "BSc", "Business", "2020", "2024", "",
                "", "Bachelor’s degree", "", false);

        var category = JobMatchScoring.score(vacancy, List.of(), List.of(education), List.of(), today)
                .categories().get(1);

        assertEquals(BigDecimal.ZERO, category.earnedPoints());
        assertEquals("MET", category.checks().get(0).status());
        assertEquals("NOT_MET", category.checks().get(1).status());
        assertEquals("Business", category.checks().get(1).recorded());
        assertEquals("BSc", category.educationEvidence().qualification());
        assertEquals("University", category.educationEvidence().institution());
        assertEquals("2024", category.educationEvidence().endDate());
    }

    @Test
    void returnsUnavailableWhenNoRequirementsApply() {
        var vacancy = new Detail(null, "", "", "NONE", "Any field", false,
                "NONE", "", null, false, false, null);

        var match = JobMatchScoring.score(vacancy, List.of(), List.of(), List.of(), today);

        assertEquals("UNAVAILABLE", match.status());
        assertNull(match.score());
    }

    private Experience experience(String id, String type, String start, String end) {
        return new Experience(id, "Developer", "Company", type, "", start, end, "", false);
    }
}
