package com.skillbridge.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "LEARNING_RESOURCE")
public class LearningResource {

    @Id
    @Column(name = "ResourceID", length = 10, nullable = false)
    private String resourceId;

    @Column(name = "Resource_Title", length = 255, nullable = false)
    private String title;

    @Column(name = "Resource_Description", columnDefinition = "longtext")
    private String description;

    @Column(name = "Resource_URL", length = 255, nullable = false)
    private String url;

    @Column(name = "Resource_Type", length = 100, nullable = false)
    private String type;

    @Column(name = "Difficulty_Level", length = 100, nullable = false)
    private String difficultyLevel;

    // The database column is DECIMAL(10,0); stored as a whole number of minutes.
    @Column(name = "Estimate_Duration", columnDefinition = "decimal(10,0)",
            precision = 10, scale = 0, nullable = false)
    private BigDecimal estimateDuration;

    @Column(name = "Resource_Status", length = 50, nullable = false)
    private String status;

    @Column(name = "Created_At", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "Updated_At")
    private LocalDateTime updatedAt;

    // Skills taught by this resource, stored in the RESOURCE_SKILL link table.
    @ManyToMany
    @JoinTable(
            name = "RESOURCE_SKILL",
            joinColumns = @JoinColumn(name = "LEARNING_RESOURCE_ResourceID"),
            inverseJoinColumns = @JoinColumn(name = "SKILL_SkillID"))
    private Set<Skill> skills = new HashSet<>();

    public LearningResource() {
    }

    public String getResourceId() { return resourceId; }
    public void setResourceId(String resourceId) { this.resourceId = resourceId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getDifficultyLevel() { return difficultyLevel; }
    public void setDifficultyLevel(String difficultyLevel) { this.difficultyLevel = difficultyLevel; }

    public BigDecimal getEstimateDuration() { return estimateDuration; }
    public void setEstimateDuration(BigDecimal estimateDuration) { this.estimateDuration = estimateDuration; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public Set<Skill> getSkills() { return skills; }
    public void setSkills(Set<Skill> skills) { this.skills = skills; }
}
