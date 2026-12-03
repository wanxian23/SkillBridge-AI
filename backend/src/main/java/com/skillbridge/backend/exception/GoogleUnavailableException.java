package com.skillbridge.backend.exception;

public class GoogleUnavailableException extends RuntimeException {
    public GoogleUnavailableException(String message) {
        super(message);
    }
}
