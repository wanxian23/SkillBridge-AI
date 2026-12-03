package com.skillbridge.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "SKILL")
public class Skill {

    @Id
    @Column(name = "SkillID", length = 10, nullable = false)
    private String skillId;

    @Column(name = "Skill_Name", length = 200, nullable = false)
    private String skillName;

    @Column(name = "Skill_Category", length = 100, nullable = false)
    private String skillCategory;

    @Column(name = "Skill_Description", length = 500, nullable = false)
    private String skillDescription;

    public Skill() {
    }

    public String getSkillId() { return skillId; }
    public void setSkillId(String skillId) { this.skillId = skillId; }

    public String getSkillName() { return skillName; }
    public void setSkillName(String skillName) { this.skillName = skillName; }

    public String getSkillCategory() { return skillCategory; }
    public void setSkillCategory(String skillCategory) { this.skillCategory = skillCategory; }

    public String getSkillDescription() { return skillDescription; }
    public void setSkillDescription(String skillDescription) { this.skillDescription = skillDescription; }
}
