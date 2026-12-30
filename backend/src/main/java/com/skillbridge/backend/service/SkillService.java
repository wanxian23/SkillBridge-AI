package com.skillbridge.backend.service;

import com.skillbridge.backend.dto.SkillCategoryResponse;
import com.skillbridge.backend.dto.SkillRequest;
import com.skillbridge.backend.dto.SkillResponse;
import com.skillbridge.backend.entity.Skill;
import com.skillbridge.backend.exception.ResourceNotFoundException;
import com.skillbridge.backend.exception.SkillInUseException;
import com.skillbridge.backend.repository.SkillRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class SkillService {

    private final SkillRepository repository;

    public SkillService(SkillRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<SkillResponse> list(String category, String keyword) {
        String categoryFilter = blankToNull(category);
        String keywordFilter = blankToNull(keyword);

        return repository.findAllByOrderBySkillCategoryAscSkillNameAsc().stream()
                .filter(s -> categoryFilter == null
                        || s.getSkillCategory().equalsIgnoreCase(categoryFilter))
                .filter(s -> keywordFilter == null
                        || s.getSkillName().toLowerCase(Locale.ROOT)
                                .contains(keywordFilter.toLowerCase(Locale.ROOT)))
                .map(SkillService::toResponse)
                .toList();
    }

    // Preserve the grouped catalogue for API callers.
    @Transactional(readOnly = true)
    public List<SkillCategoryResponse> listCategories() {
        Map<String, List<SkillResponse>> grouped = new LinkedHashMap<>();
        for (Skill skill : repository.findAllByOrderBySkillCategoryAscSkillNameAsc()) {
            grouped.computeIfAbsent(skill.getSkillCategory(), k -> new java.util.ArrayList<>())
                    .add(toResponse(skill));
        }
        return grouped.entrySet().stream()
                .map(e -> new SkillCategoryResponse(e.getKey(), e.getValue()))
                .toList();
    }

    @Transactional
    public SkillResponse create(SkillRequest request) {
        validate(request);

        String name = request.skillName().trim();
        String category = request.skillCategory().trim();
        if (repository.existsBySkillNameIgnoreCaseAndSkillCategoryIgnoreCase(name, category)) {
            throw new IllegalArgumentException(
                    "This skill already exists in that category.");
        }

        return toResponse(insert(request));
    }

    Skill findOrCreateForResource(String name) {
        var request = new SkillRequest(name, "Admin defined", "Added from the learning resource catalogue.");
        validate(request);
        return repository.findFirstBySkillNameIgnoreCaseOrderBySkillId(name.trim())
                .orElseGet(() -> insert(request));
    }

    String findOrCreateForJobSeeker(String name) {
        var request = new SkillRequest(name, "Job Seeker Defined", "Added from a job seeker profile.");
        validate(request);
        return repository.findFirstBySkillNameIgnoreCaseOrderBySkillId(name.trim())
                .orElseGet(() -> {
                    Skill created = insert(request);
                    repository.flush();
                    return created;
                }).getSkillId();
    }

    private Skill insert(SkillRequest request) {
        Skill skill = new Skill();
        skill.setSkillId(generateSkillId());
        apply(skill, request);
        return repository.save(skill);
    }

    @Transactional
    public SkillResponse update(String skillId, SkillRequest request) {
        validate(request);

        Skill skill = repository.findForUpdate(skillId)
                .orElseThrow(() -> new ResourceNotFoundException("Skill not found."));

        boolean sameIdentity = skill.getSkillName().equalsIgnoreCase(request.skillName().trim())
                && skill.getSkillCategory().equalsIgnoreCase(request.skillCategory().trim());
        if (!sameIdentity && repository.existsBySkillNameIgnoreCaseAndSkillCategoryIgnoreCase(
                request.skillName().trim(), request.skillCategory().trim())) {
            throw new IllegalArgumentException(
                    "This skill already exists in that category.");
        }

        apply(skill, request);
        return toResponse(repository.save(skill));
    }

    @Transactional
    public void delete(String skillId) {
        // Lock the parent before checking usage so a foreign-key insert cannot race the delete.
        Skill skill = repository.findForUpdate(skillId)
                .orElseThrow(() -> new ResourceNotFoundException("Skill not found."));
        List<String> usage = repository.findUsage(skillId);
        if (!usage.isEmpty()) {
            throw new SkillInUseException("This skill is still used in "
                    + String.join(", ", usage) + ". Remove or replace those links before deleting it.");
        }
        repository.delete(skill);
    }

    private String generateSkillId() {
        String id;
        do {
            id = "SK" + UUID.randomUUID().toString()
                    .replace("-", "")
                    .substring(0, 8)
                    .toUpperCase(Locale.ROOT);
        } while (repository.existsById(id));
        return id;
    }

    private void apply(Skill skill, SkillRequest request) {
        skill.setSkillName(request.skillName().trim());
        skill.setSkillCategory(request.skillCategory().trim());
        skill.setSkillDescription(request.skillDescription().trim());
    }

    private void validate(SkillRequest request) {
        if (request == null) {
            throw new IllegalArgumentException("Skill details are required.");
        }
        if (request.skillName() == null || request.skillName().isBlank()
                || request.skillName().trim().length() > 200) {
            throw new IllegalArgumentException(
                    "Skill name is required and must not exceed 200 characters.");
        }
        if (request.skillCategory() == null || request.skillCategory().isBlank()
                || request.skillCategory().trim().length() > 100) {
            throw new IllegalArgumentException(
                    "Skill category is required and must not exceed 100 characters.");
        }
        if (request.skillDescription() == null || request.skillDescription().isBlank()
                || request.skillDescription().trim().length() > 500) {
            throw new IllegalArgumentException(
                    "Skill description is required and must not exceed 500 characters.");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    static SkillResponse toResponse(Skill skill) {
        return new SkillResponse(
                skill.getSkillId(),
                skill.getSkillName(),
                skill.getSkillCategory(),
                skill.getSkillDescription());
    }
}
