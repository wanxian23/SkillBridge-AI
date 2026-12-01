package com.skillbridge.backend.exception;

public class SkillInUseException extends RuntimeException {
    public SkillInUseException(String message) {
        super(message);
    }
}
