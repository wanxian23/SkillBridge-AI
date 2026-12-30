package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.JobSeekerVacancy.BrowseResult;
import com.skillbridge.backend.dto.JobSeekerVacancy.Detail;
import com.skillbridge.backend.dto.JobSeekerVacancy.Skill;
import com.skillbridge.backend.dto.SavedSkillGapAnalysis;
import com.skillbridge.backend.dto.JobSeekerVacancy.SavedAnalysis;
import com.skillbridge.backend.dto.JobSeekerProfile.Education;
import com.skillbridge.backend.dto.JobSeekerProfile.Experience;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import com.skillbridge.backend.exception.ResourceNotFoundException;
import com.skillbridge.backend.repository.JobSeekerProfileRepository;
import com.skillbridge.backend.repository.JobSeekerVacancyRepository;
import com.skillbridge.backend.repository.SkillGapAnalysisRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import tools.jackson.databind.json.JsonMapper;

@Service
@Transactional(readOnly = true)
public class JobSeekerVacancyService {
    private static final ZoneId MALAYSIA = ZoneId.of("Asia/Kuala_Lumpur");
    private final JobSeekerVacancyRepository vacancies;
    private final JobSeekerProfileRepository profiles;
    private final SkillGapAnalysisRepository analyses;
    private final JsonMapper json = JsonMapper.builder().build();

    public JobSeekerVacancyService(JobSeekerVacancyRepository vacancies, JobSeekerProfileRepository profiles,
                                   SkillGapAnalysisRepository analyses) {
        this.vacancies = vacancies;
        this.profiles = profiles;
        this.analyses = analyses;
    }

    public List<BrowseResult> list(String userId) {
        LocalDate today = LocalDate.now(MALAYSIA);
        var openVacancies = vacancies.list(userId, today);
        if (openVacancies.isEmpty()) return List.of();

        var skillsByVacancy = vacancies.listSkills(userId, today);
        var education = profiles.listEducation(userId);
        var experience = profiles.listExperience(userId);
        return openVacancies.stream().map(detail -> {
            var skills = skillsByVacancy.getOrDefault(detail.vacancy().id(), List.of());
            var match = JobMatchScoring.score(detail, skills, education, experience, today);
            return new BrowseResult(detail.vacancy(), skills.stream().map(Skill::name).toList(),
                    match.score(), match.status(), detail.vacancyStatus());
        }).sorted(Comparator.comparing(BrowseResult::score, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    public Detail detail(String id, String userId) {
        return assess(id, userId, true).detail();
    }

    public List<SavedSkillGapAnalysis.Summary> listAnalyses(String userId) {
        return analyses.list(userId, LocalDate.now(MALAYSIA));
    }

    public SavedSkillGapAnalysis getAnalysis(String userId, String id) {
        return analyses.get(userId, id);
    }

    List<Skill> roadmapSkills(String analysisId) {
        return analyses.skills(analysisId);
    }

    public SavedSkillGapAnalysis getAvailableAnalysis(String userId, String id) {
        var analysis = getAnalysis(userId, id);
        var vacancyId = new BigDecimal(analysis.analysis().vacancyId());
        if (vacancies.find(vacancyId, userId, LocalDate.now(MALAYSIA)).isEmpty()) {
            throw new ResourceNotFoundException("This vacancy is no longer available for skill gap analysis.");
        }
        return analysis;
    }

    @Transactional
    public SavedAnalysis saveAnalysis(String id, String userId) {
        if (!profiles.lockAccount(userId)) {
            throw new InvalidCredentialsException("Job Seeker account not found.");
        }
        var assessment = assess(id, userId, false);
        var detail = assessment.detail();
        var match = detail.match();
        BigDecimal vacancyId = new BigDecimal(detail.vacancy().id());
        String snapshot = json.writeValueAsString(assessment.inputs());
        String analysisId = analyses.findSnapshot(userId, vacancyId, match.scoringVersion(), snapshot)
                .orElseGet(() -> {
                    profiles.ensureSeekerProfile(userId);
                    return analyses.insert(userId, vacancyId, snapshot, match);
                });
        return new SavedAnalysis(analysisId, detail);
    }

    private Assessment assess(String id, String userId, boolean includeAppliedVacancies) {
        if (!id.matches("[0-9]{1,38}")) throw new ResourceNotFoundException("Vacancy not found.");

        LocalDate today = LocalDate.now(MALAYSIA);
        BigDecimal vacancyId = new BigDecimal(id);
        var open = vacancies.find(vacancyId, userId, today);
        Detail vacancy = (includeAppliedVacancies ? open.or(() -> vacancies.findApplied(vacancyId, userId)) : open)
                .orElseThrow(() -> new ResourceNotFoundException("Vacancy not found."));
        var skills = vacancies.skills(vacancyId, userId);
        var education = profiles.listEducation(userId);
        var experience = profiles.listExperience(userId);
        var match = JobMatchScoring.score(vacancy, skills, education, experience, today);

        var detail = new Detail(vacancy.vacancy(), vacancy.description(), vacancy.qualificationRequirement(),
                vacancy.minimumQualificationLevel(), vacancy.acceptedFields(), vacancy.acceptsEquivalentQualification(),
                vacancy.experienceType(), vacancy.experienceRequirement(), vacancy.minimumExperienceMonths(),
                vacancy.acceptsInternshipExperience(), vacancy.acceptsProjectEvidence(), match, open.isPresent(), vacancy.vacancyStatus());
        return new Assessment(detail, new AnalysisInputs(today.toString(),
                vacancy.minimumQualificationLevel(), vacancy.acceptedFields(), vacancy.acceptsEquivalentQualification(),
                vacancy.experienceType(), vacancy.minimumExperienceMonths(), vacancy.acceptsInternshipExperience(),
                vacancy.acceptsProjectEvidence(), skills, education, experience));
    }

    private record Assessment(Detail detail, AnalysisInputs inputs) {}

    private record AnalysisInputs(String assessedOn, String minimumQualificationLevel, String acceptedFields,
            boolean acceptsEquivalentQualification, String experienceType, Integer minimumExperienceMonths,
            boolean acceptsInternshipExperience, boolean acceptsProjectEvidence, List<Skill> skills,
            List<Education> education, List<Experience> experience) {}
}
