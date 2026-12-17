package com.skillbridge.backend.repository;

import com.skillbridge.backend.entity.Skill;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SkillRepository extends JpaRepository<Skill, String> {

    List<Skill> findAllByOrderBySkillCategoryAscSkillNameAsc();

    boolean existsBySkillNameIgnoreCaseAndSkillCategoryIgnoreCase(String skillName, String skillCategory);

    Optional<Skill> findFirstBySkillNameIgnoreCaseOrderBySkillId(String skillName);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Skill s where s.skillId = :id")
    Optional<Skill> findForUpdate(@Param("id") String id);

    @Query(value = """
            SELECT 'learning resources' WHERE EXISTS (SELECT 1 FROM RESOURCE_SKILL WHERE SKILL_SkillID = :id)
            UNION ALL
            SELECT 'job requirements' WHERE EXISTS (SELECT 1 FROM JOB_REQUIRED_SKILL WHERE SKILL_SkillID = :id)
            UNION ALL
            SELECT 'job seeker profiles' WHERE EXISTS (SELECT 1 FROM SEEKER_SKILL WHERE SKILL_SkillID = :id)
            UNION ALL
            SELECT 'skill gap records' WHERE EXISTS (SELECT 1 FROM SKILL_GAP_DETAIL WHERE SKILL_SkillID = :id)
            """, nativeQuery = true)
    List<String> findUsage(@Param("id") String id);
}
