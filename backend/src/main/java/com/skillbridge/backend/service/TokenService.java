package com.skillbridge.backend.service;

import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HexFormat;

@Service
public class TokenService {

    private static final int TOKEN_SIZE = 32;

    private final SecureRandom secureRandom = new SecureRandom();

    public String generateToken() {

        byte[] tokenBytes = new byte[TOKEN_SIZE];

        secureRandom.nextBytes(tokenBytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(tokenBytes);
    }

    public String hashToken(String token) {

        try {
            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] hashedBytes = digest.digest(
                    token.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(hashedBytes);

        } catch (NoSuchAlgorithmException ex) {

            throw new IllegalStateException(
                    "Unable to hash login token.", ex);
        }
    }
}