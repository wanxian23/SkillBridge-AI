package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerProfile.Education;
import com.skillbridge.backend.dto.JobSeekerProfile.Experience;
import com.skillbridge.backend.dto.JobSeekerVacancy.Category;
import com.skillbridge.backend.dto.JobSeekerVacancy.Detail;
import com.skillbridge.backend.dto.JobSeekerVacancy.EducationEvidence;
import com.skillbridge.backend.dto.JobSeekerVacancy.Match;
import com.skillbridge.backend.dto.JobSeekerVacancy.RequirementCheck;
import com.skillbridge.backend.dto.JobSeekerVacancy.Skill;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

final class JobMatchScoring {
    private static final int VERSION = 2;
    private static final int SKILLS = 50;
    private static final int EDUCATION = 25;
    private static final int EXPERIENCE = 25;

    private JobMatchScoring() {}

    static Match score(Detail vacancy, List<Skill> requirements, List<Education> education,
                       List<Experience> experience, LocalDate today) {
        List<Skill> skills = requirements.stream().map(JobMatchScoring::evaluateSkill).toList();
        List<Category> categories = List.of(skills(skills), education(vacancy, education, today),
                experience(vacancy, experience, today));
        int applicable = categories.stream().mapToInt(Category::weight).sum();
        if (applicable == 0) return new Match(VERSION, "UNAVAILABLE", null, null, categories, skills);

        BigDecimal score = percentage(categories, Category::earnedPoints, applicable);
        boolean provisional = categories.stream().anyMatch(category -> category.status().equals("PROVISIONAL"));
        BigDecimal upper = provisional ? percentage(categories, Category::possiblePoints, applicable) : null;
        return new Match(VERSION, provisional ? "PROVISIONAL" : "COMPLETE", score, upper, categories, skills);
    }

    private static BigDecimal percentage(List<Category> categories,
                                         java.util.function.Function<Category, BigDecimal> points, int applicable) {
        return categories.stream().map(points).reduce(BigDecimal.ZERO, BigDecimal::add)
                .multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(applicable), 2, RoundingMode.HALF_UP);
    }

    private static Skill evaluateSkill(Skill requirement) {
        int current = proficiency(requirement.currentProficiency());
        int required = proficiency(requirement.requiredProficiency());
        String status = current == 0 || required == 0 ? "UNKNOWN" : current >= required ? "MET" : "BELOW_REQUIRED";
        return new Skill(requirement.skillId(), requirement.name(), requirement.requiredProficiency(),
                requirement.currentProficiency(), requirement.mandatory(), status);
    }

    private static Category skills(List<Skill> skills) {
        if (skills.isEmpty()) return unused("SKILLS", "The vacancy lists no skill requirements.");
        int total = 0;
        int earned = 0;
        int unknown = 0;
        for (Skill skill : skills) {
            int units = skill.mandatory() ? 2 : 1;
            total += units;
            if (skill.status().equals("MET")) earned += units;
            if (skill.status().equals("UNKNOWN")) unknown += units;
        }
        return new Category("SKILLS", SKILLS, weighted(SKILLS, earned, total),
                weighted(SKILLS, earned + unknown, total), unknown == 0 ? "COMPLETE" : "PROVISIONAL",
                "Mandatory skills count twice. Each skill earns points when its recorded proficiency meets the requirement.",
                List.of(), null);
    }

    private static Category education(Detail vacancy, List<Education> entries, LocalDate today) {
        String minimum = normalize(vacancy.minimumQualificationLevel());
        List<String> fields = Arrays.stream(normalize(vacancy.acceptedFields()).split("[,;/\\n]+|\\s+or\\s+"))
                .map(String::strip).filter(field -> !field.isEmpty()).toList();
        if (fields.contains("any") || fields.contains("any field") || fields.contains("any discipline")
                || fields.contains("not specified") || fields.contains("none")
                || normalize(vacancy.acceptedFields()).equals("n/a")) fields = List.of();
        boolean hasMinimum = !List.of("", "none", "no minimum", "not specified").contains(minimum);
        if (!hasMinimum && fields.isEmpty()) return unused("EDUCATION", "No minimum level or accepted field is specified.");

        int requiredLevel = qualificationRank(minimum);
        List<RequirementCheck> bestChecks = educationChecks(vacancy, null, hasMinimum, fields, requiredLevel);
        Education bestEntry = null;
        Education pendingEntry = null;
        boolean unknown = entries.isEmpty() || vacancy.acceptsEquivalentQualification();
        for (Education entry : entries) {
            LocalDate completion = date(entry.endDate(), false);
            if (Boolean.TRUE.equals(entry.current()) || completion == null || completion.isAfter(today)) {
                unknown = true;
                if (pendingEntry == null) pendingEntry = entry;
                continue;
            }
            List<RequirementCheck> checks = educationChecks(vacancy, entry, hasMinimum, fields, requiredLevel);
            if (checks.stream().allMatch(check -> check.status().equals("MET"))) {
                return points("EDUCATION", EDUCATION, EDUCATION, false,
                        "A completed education entry meets the stated level and field requirements.", checks,
                        evidence(entry, "COMPLETED"));
            }
            unknown |= checks.stream().anyMatch(check -> check.status().equals("UNKNOWN"));
            if (bestEntry == null || documentedChecks(checks) > documentedChecks(bestChecks)) {
                bestChecks = checks;
                bestEntry = entry;
            }
        }
        return points("EDUCATION", EDUCATION, 0, unknown, unknown
                ? "Add completed qualification evidence or confirm an accepted equivalent with the recruiter."
                : "No completed education entry meets the stated level and field requirements.", bestChecks,
                bestEntry != null ? evidence(bestEntry, "COMPLETED") : evidence(pendingEntry, "UNCONFIRMED"));
    }

    private static EducationEvidence evidence(Education entry, String status) {
        return entry == null ? null : new EducationEvidence(entry.qualification(), entry.qualificationLevel(),
                entry.fieldOfStudy(), entry.institution(), entry.endDate(), status);
    }

    private static List<RequirementCheck> educationChecks(Detail vacancy, Education entry,
            boolean hasMinimum, List<String> fields, int requiredLevel) {
        List<RequirementCheck> checks = new ArrayList<>();
        if (hasMinimum) {
            String actual = entry == null ? null : entry.qualificationLevel();
            int level = qualificationRank(actual);
            String status = level == 0 || requiredLevel == 0 ? "UNKNOWN" : level >= requiredLevel ? "MET" : "NOT_MET";
            checks.add(new RequirementCheck("Qualification level", vacancy.minimumQualificationLevel(), actual, status));
        }
        if (!fields.isEmpty()) {
            String actual = entry == null ? null : entry.fieldOfStudy();
            String field = normalize(actual);
            String status = field.isEmpty() ? "UNKNOWN" : fields.contains(field) ? "MET" : "NOT_MET";
            checks.add(new RequirementCheck("Field of study", vacancy.acceptedFields(), actual, status));
        }
        return List.copyOf(checks);
    }

    private static int documentedChecks(List<RequirementCheck> checks) {
        return checks.stream().mapToInt(check -> switch (check.status()) {
            case "MET" -> 3;
            case "NOT_MET" -> 1;
            default -> 0;
        }).sum();
    }

    private static Category experience(Detail vacancy, List<Experience> entries, LocalDate today) {
        if (!List.of("required", "preferred").contains(normalize(vacancy.experienceType()))) {
            return unused("EXPERIENCE", "The vacancy does not specify required or preferred experience.");
        }
        Integer minimum = vacancy.minimumExperienceMonths();
        if (minimum == null || minimum <= 0) {
            return minimum != null && minimum == 0
                    ? unused("EXPERIENCE", "The vacancy asks for zero months of experience.")
                    : points("EXPERIENCE", EXPERIENCE, 0, true, "The vacancy has no usable minimum duration.",
                            List.of());
        }
        List<DateRange> ranges = new ArrayList<>();
        boolean unknown = entries.isEmpty() || vacancy.acceptsProjectEvidence();
        for (Experience entry : entries) {
            String type = normalize(entry.employmentType());
            if (!vacancy.acceptsInternshipExperience() && type.contains("intern")) continue;
            LocalDate start = date(entry.startDate(), false);
            LocalDate end = Boolean.TRUE.equals(entry.current()) ? today : date(entry.endDate(), true);
            if (end != null && end.isAfter(today)) end = today;
            if (start == null || end == null || end.isBefore(start)
                    || !vacancy.acceptsInternshipExperience() && type.isEmpty()) {
                unknown = true;
                continue;
            }
            ranges.add(new DateRange(start, end));
        }
        long months = months(ranges);
        boolean met = months >= minimum;
        String status = met ? "MET" : unknown ? "UNKNOWN" : "NOT_MET";
        return points("EXPERIENCE", EXPERIENCE, met ? EXPERIENCE : 0, !met && unknown,
                "The profile documents " + months + " of " + minimum + " months. Review role relevance separately.",
                List.of(new RequirementCheck("Work duration", monthLabel(minimum),
                        ranges.isEmpty() && unknown ? null : monthLabel(months), status)));
    }

    private static String monthLabel(long months) {
        return months + (months == 1 ? " month" : " months");
    }

    private static long months(List<DateRange> ranges) {
        ranges.sort(Comparator.comparing(DateRange::start));
        long months = 0;
        DateRange merged = null;
        for (DateRange range : ranges) {
            if (merged == null) {
                merged = range;
            } else if (!range.start().isAfter(merged.end())) {
                if (range.end().isAfter(merged.end())) merged = new DateRange(merged.start(), range.end());
            } else {
                months += ChronoUnit.MONTHS.between(merged.start(), merged.end());
                merged = range;
            }
        }
        return merged == null ? months : months + ChronoUnit.MONTHS.between(merged.start(), merged.end());
    }

    private static LocalDate date(String value, boolean end) {
        if (value == null || value.isBlank()) return null;
        try {
            if (value.length() == 4) return LocalDate.parse(value + (end ? "-01-01" : "-12-31"));
            if (value.length() == 7) {
                YearMonth month = YearMonth.parse(value);
                return end ? month.atDay(1) : month.atEndOfMonth();
            }
            return LocalDate.parse(value);
        } catch (DateTimeParseException invalidDate) {
            return null;
        }
    }

    private static Category unused(String name, String explanation) {
        return new Category(name, 0, BigDecimal.ZERO, BigDecimal.ZERO, "NOT_APPLICABLE", explanation, List.of(), null);
    }

    private static Category points(String name, int weight, int earned, boolean unknown, String explanation,
                                   List<RequirementCheck> checks) {
        return points(name, weight, earned, unknown, explanation, checks, null);
    }

    private static Category points(String name, int weight, int earned, boolean unknown, String explanation,
                                   List<RequirementCheck> checks, EducationEvidence evidence) {
        return new Category(name, weight, BigDecimal.valueOf(earned), BigDecimal.valueOf(unknown ? weight : earned),
                unknown ? "PROVISIONAL" : "COMPLETE", explanation, checks, evidence);
    }

    private static BigDecimal weighted(int weight, int units, int total) {
        return BigDecimal.valueOf((long) weight * units).divide(BigDecimal.valueOf(total), 8, RoundingMode.HALF_UP);
    }

    private static String normalize(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT).replace('’', '\'')
                .strip().replaceAll("[ \\t]+", " ");
    }

    private static int proficiency(String value) {
        return switch (normalize(value)) {
            case "beginner" -> 1;
            case "intermediate" -> 2;
            case "advanced" -> 3;
            default -> 0;
        };
    }

    private static int qualificationRank(String value) {
        return switch (normalize(value)) {
            case "spm", "secondary school (spm or equivalent)" -> 1;
            case "stpm", "foundation", "pre-university (stpm, matriculation or foundation)" -> 2;
            case "certificate" -> 3;
            case "diploma" -> 4;
            case "advanced diploma", "advanced_diploma" -> 5;
            case "degree", "bachelor", "bachelor's degree", "bachelors degree" -> 6;
            case "postgraduate certificate or diploma", "postgraduate" -> 7;
            case "masters", "master's degree", "masters degree" -> 8;
            case "doctorate", "phd" -> 9;
            default -> 0;
        };
    }

    private record DateRange(LocalDate start, LocalDate end) {}
}
