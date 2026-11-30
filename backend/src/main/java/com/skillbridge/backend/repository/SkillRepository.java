package com.skillbridge.backend.repository;

import com.skillbridge.backend.entity.Skill;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SkillRepository extends JpaRepository<Skill, String> {

    List<Skill> findAllByOrderBySkillCategoryAscSkillNameAsc();

    boolean existsBySkillNameIgnoreCaseAndSkillCategoryIgnoreCase(String skillName, String skillCategory);
}
