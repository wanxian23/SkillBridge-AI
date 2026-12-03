package com.skillbridge.backend.service;

import com.skillbridge.backend.exception.GoogleUnavailableException;
import com.skillbridge.backend.exception.InvalidCredentialsException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;

@Service
public class GoogleIdentityService {
    private final JwtDecoder decoder;

    public GoogleIdentityService(@Value("${app.security.google.client-id}") String clientId) {
        if (clientId.isBlank()) {
            decoder = null;
            return;
        }

        NimbusJwtDecoder googleDecoder = NimbusJwtDecoder
                .withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs").build();
        googleDecoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefault(),
                token -> {
                    String issuer = token.getClaimAsString("iss");
                    String authorizedParty = token.getClaimAsString("azp");
                    if (("https://accounts.google.com".equals(issuer) || "accounts.google.com".equals(issuer))
                            && token.getAudience() != null
                            && token.getAudience().contains(clientId)
                            && (authorizedParty == null ? token.getAudience().size() == 1 : clientId.equals(authorizedParty))
                            && token.getExpiresAt() != null
                            && token.getSubject() != null && !token.getSubject().isBlank()
                            && token.getSubject().length() <= 255
                            && Boolean.TRUE.equals(token.getClaimAsBoolean("email_verified"))) {
                        return OAuth2TokenValidatorResult.success();
                    }
                    return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"));
                }));
        decoder = googleDecoder;
    }

    public Jwt verify(String credential) {
        if (decoder == null) {
            throw new GoogleUnavailableException("Google sign-in is not configured.");
        }
        if (credential == null || credential.isBlank() || credential.length() > 8192) {
            throw new InvalidCredentialsException("A valid Google credential is required.");
        }
        try {
            return decoder.decode(credential);
        } catch (JwtException | IllegalArgumentException ex) {
            throw new InvalidCredentialsException("Google sign-in could not be verified.");
        }
    }
}
