package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.LearningResourceDemand;
import com.skillbridge.backend.dto.LearningResourceRequest;
import com.skillbridge.backend.dto.LearningResourceResponse;
import com.skillbridge.backend.dto.SkillResponse;
import com.skillbridge.backend.entity.LearningResource;
import com.skillbridge.backend.entity.Skill;
import com.skillbridge.backend.exception.ResourceNotFoundException;
import com.skillbridge.backend.repository.LearningResourceRepository;
import com.skillbridge.backend.repository.JobSeekerRoadmapRepository;
import com.skillbridge.backend.repository.SkillRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class LearningResourceService {

    // These values mirror the CHECK constraints in database/schema.sql.
    private static final Set<String> TYPES =
            Set.of("ARTICLE", "VIDEO", "COURSE", "DOCUMENTATION");
    private static final Set<String> DIFFICULTIES =
            Set.of("BEGINNER", "INTERMEDIATE", "ADVANCED");
    private static final Set<String> STATUSES =
            Set.of("ACTIVE", "INACTIVE");

    private static final int MAX_DURATION_MINUTES = 100_000;

    private final LearningResourceRepository repository;
    private final SkillRepository skillRepository;
    private final SkillService skillService;
    private final JobSeekerRoadmapRepository roadmaps;
    private final NotificationService notifications;

    public LearningResourceService(
            LearningResourceRepository repository,
            SkillRepository skillRepository, SkillService skillService,
            JobSeekerRoadmapRepository roadmaps, NotificationService notifications) {
        this.repository = repository;
        this.skillRepository = skillRepository;
        this.skillService = skillService;
        this.roadmaps = roadmaps;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<LearningResourceDemand> missingResources() {
        return roadmaps.missingResources();
    }

    @Transactional(readOnly = true)
    public List<LearningResourceResponse> list(String status, String keyword) {
        String statusFilter = status == null || status.isBlank()
                ? null : status.trim().toUpperCase(Locale.ROOT);
        String keywordFilter = keyword == null || keyword.isBlank()
                ? null : keyword.trim().toLowerCase(Locale.ROOT);

        return repository.findAllByOrderByCreatedAtDesc().stream()
                .filter(r -> statusFilter == null || statusFilter.equals(r.getStatus()))
                .filter(r -> keywordFilter == null
                        || r.getTitle().toLowerCase(Locale.ROOT).contains(keywordFilter))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public LearningResourceResponse get(String resourceId) {
        return toResponse(find(resourceId));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LearningResourceResponse create(LearningResourceRequest request) {
        validate(request);

        LearningResource resource = new LearningResource();
        resource.setResourceId(generateResourceId());
        resource.setCreatedAt(LocalDateTime.now());
        resource.setUpdatedAt(null);
        apply(resource, request);

        return saveAndNotify(resource, Set.of());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LearningResourceResponse update(String resourceId, LearningResourceRequest request) {
        validate(request);

        LearningResource resource = find(resourceId);
        Set<String> previousActiveSkills = "ACTIVE".equals(resource.getStatus())
                ? resource.getSkills().stream().map(Skill::getSkillId).collect(Collectors.toSet()) : Set.of();
        apply(resource, request);
        resource.setUpdatedAt(LocalDateTime.now());

        return saveAndNotify(resource, previousActiveSkills);
    }

    private LearningResourceResponse saveAndNotify(LearningResource resource, Set<String> previousActiveSkills) {
        var saved = repository.saveAndFlush(resource);
        if ("ACTIVE".equals(saved.getStatus())) {
            var newActiveSkills = saved.getSkills().stream().map(Skill::getSkillId)
                    .filter(skillId -> !previousActiveSkills.contains(skillId)).sorted().toList();
            var recipients = new LinkedHashMap<String, String>();
            for (String skillId : newActiveSkills) {
                roadmaps.lockResourceDemand(skillId);
                roadmaps.setResourceDemand(skillId, false);
                if (!roadmaps.hasOtherActiveResource(skillId, saved.getResourceId())) {
                    for (var waiting : roadmaps.waitingForResource(skillId, saved.getResourceId())) {
                        recipients.putIfAbsent(waiting.userId(), waiting.roadmapId());
                    }
                }
            }
            recipients.forEach((userId, roadmapId) -> notifications.notifyUser(userId,
                    "A learning resource is ready", "“" + saved.getTitle() + "” is now available for a skill in your roadmap.",
                    "/jobseeker/learning-roadmap/" + roadmapId));
        }
        return toResponse(saved);
    }

    @Transactional
    public void delete(String resourceId) {
        repository.delete(find(resourceId));
    }

    private LearningResource find(String resourceId) {
        return repository.findById(resourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Learning resource not found."));
    }

    private String generateResourceId() {
        String id;
        do {
            id = "LR" + UUID.randomUUID().toString()
                    .replace("-", "")
                    .substring(0, 8)
                    .toUpperCase(Locale.ROOT);
        } while (repository.existsById(id));
        return id;
    }

    private void apply(LearningResource resource, LearningResourceRequest request) {
        resource.setTitle(request.title().trim());
        resource.setDescription(request.description() == null || request.description().isBlank()
                ? null : request.description().trim());
        resource.setUrl(request.url().trim());
        resource.setType(request.type().trim().toUpperCase(Locale.ROOT));
        resource.setDifficultyLevel(request.difficultyLevel().trim().toUpperCase(Locale.ROOT));
        resource.setEstimateDuration(BigDecimal.valueOf(request.estimateDuration()));
        resource.setStatus(request.status().trim().toUpperCase(Locale.ROOT));

        // Replace the linked skills (RESOURCE_SKILL rows) with the requested set.
        Set<String> wantedIds = new LinkedHashSet<>(request.skillIds() == null ? List.of() : request.skillIds());
        List<Skill> found = skillRepository.findAllById(wantedIds);
        if (found.size() != wantedIds.size()) {
            throw new IllegalArgumentException("One or more selected skills do not exist.");
        }
        resource.getSkills().clear();
        resource.getSkills().addAll(found);
        if (request.newSkillNames() != null) {
            request.newSkillNames().stream().map(skillService::findOrCreateForResource).forEach(resource.getSkills()::add);
        }
    }

    private void validate(LearningResourceRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Learning resource details are required.");
        }

        if (request.title() == null || request.title().isBlank()
                || request.title().trim().length() > 255) {
            throw new IllegalArgumentException(
                    "Title is required and must not exceed 255 characters.");
        }

        if (request.url() == null || request.url().isBlank()
                || request.url().trim().length() > 255
                || !request.url().trim().matches("^https?://\\S+$")) {
            throw new IllegalArgumentException(
                    "A valid http or https URL (up to 255 characters) is required.");
        }

        if (request.type() == null
                || !TYPES.contains(request.type().trim().toUpperCase(Locale.ROOT))) {
            throw new IllegalArgumentException(
                    "Type must be ARTICLE, VIDEO, COURSE or DOCUMENTATION.");
        }

        if (request.difficultyLevel() == null
                || !DIFFICULTIES.contains(request.difficultyLevel().trim().toUpperCase(Locale.ROOT))) {
            throw new IllegalArgumentException(
                    "Difficulty level must be BEGINNER, INTERMEDIATE or ADVANCED.");
        }

        if (request.estimateDuration() == null
                || request.estimateDuration() <= 0
                || request.estimateDuration() > MAX_DURATION_MINUTES) {
            throw new IllegalArgumentException(
                    "Estimated duration must be a whole number of minutes greater than 0.");
        }

        if (request.status() == null
                || !STATUSES.contains(request.status().trim().toUpperCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Status must be ACTIVE or INACTIVE.");
        }

        boolean hasIds = request.skillIds() != null && !request.skillIds().isEmpty();
        boolean hasNames = request.newSkillNames() != null && !request.newSkillNames().isEmpty();
        if ((!hasIds && !hasNames) || (hasIds && request.skillIds().stream().anyMatch(id -> id == null || id.isBlank()))) {
            throw new IllegalArgumentException("Select at least one skill this resource teaches.");
        }
    }

    private LearningResourceResponse toResponse(LearningResource r) {
        List<SkillResponse> skills = r.getSkills().stream()
                .sorted(Comparator.comparing(Skill::getSkillName))
                .map(SkillService::toResponse)
                .toList();

        return new LearningResourceResponse(
                r.getResourceId(),
                r.getTitle(),
                r.getDescription(),
                r.getUrl(),
                r.getType(),
                r.getDifficultyLevel(),
                r.getEstimateDuration().intValue(),
                r.getStatus(),
                skills,
                r.getCreatedAt(),
                r.getUpdatedAt());
    }
}
