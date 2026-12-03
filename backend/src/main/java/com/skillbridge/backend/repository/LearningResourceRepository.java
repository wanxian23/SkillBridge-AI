package com.skillbridge.backend.repository;

import com.skillbridge.backend.entity.LearningResource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningResourceRepository extends JpaRepository<LearningResource, String> {

    List<LearningResource> findAllByOrderByCreatedAtDesc();
}
