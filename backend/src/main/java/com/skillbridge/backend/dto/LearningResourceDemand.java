package com.skillbridge.backend.dto;

import java.time.LocalDate;

public record LearningResourceDemand(String skillId, String skillName, long seekerCount, LocalDate waitingSince) {}
