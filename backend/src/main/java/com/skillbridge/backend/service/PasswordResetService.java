package com.skillbridge.backend.service;

import com.skillbridge.backend.entity.User;
import com.skillbridge.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.Locale;

@Service
public class PasswordResetService {
    static final int PIN_MINUTES = 10;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int MAX_ATTEMPTS = 5;

    private final UserRepository users;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final ApplicationEventPublisher events;
    private final byte[] secret;

    public PasswordResetService(UserRepository users, JdbcTemplate jdbc, PasswordEncoder passwords,
            ApplicationEventPublisher events, @Value("${app.password-reset.secret}") String secret) {
        this.users = users;
        this.jdbc = jdbc;
        this.passwords = passwords;
        this.events = events;
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
    }

    public boolean isConfigured() {
        return secret.length >= 32;
    }

    @Transactional
    public void request(String email) {
        User user = users.findByEmailForUpdate(normalize(email)).orElse(null);
        if (!eligible(user)) return;
        issue(user, Purpose.RESET);
    }

    boolean issue(User user, Purpose purpose) {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        Challenge previous = findChallenge(user.getUserId(), purpose);
        if (previous != null && now.isBefore(previous.issuedAt().plusMinutes(1))) return false;

        String pin = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
        String digest = HexFormat.of().formatHex(digest(user, pin, purpose));
        if (previous == null) {
            jdbc.update("""
                    INSERT INTO %s (UserID, Pin_Digest, Issued_At, Attempts_Left)
                    VALUES (?, ?, ?, ?)
                    """.formatted(purpose.table), user.getUserId(), digest, now, MAX_ATTEMPTS);
        } else {
            jdbc.update("""
                    UPDATE %s SET Pin_Digest = ?, Issued_At = ?, Attempts_Left = ?
                    WHERE UserID = ?
                    """.formatted(purpose.table), digest, now, MAX_ATTEMPTS, user.getUserId());
        }
        events.publishEvent(new PasswordResetMail.PinRequested(user.getEmail(), pin, purpose == Purpose.VERIFY));
        return true;
    }

    @Transactional
    public boolean confirm(String email, String pin, String newPassword) {
        User user = users.findByEmailForUpdate(normalize(email)).orElse(null);
        if (!eligible(user) || !consume(user, pin, Purpose.RESET)) return false;

        user.setPassword(passwords.encode(newPassword));
        user.setLoginToken(null);
        user.setLoginTokenExpiry(null);
        return true;
    }

    boolean consume(User user, String pin, Purpose purpose) {
        Challenge challenge = findChallenge(user.getUserId(), purpose);
        if (challenge == null || challenge.digest() == null || challenge.attemptsLeft() <= 0
                || !LocalDateTime.now(ZoneOffset.UTC).isBefore(challenge.issuedAt().plusMinutes(PIN_MINUTES))) {
            return false;
        }
        if (!MessageDigest.isEqual(HexFormat.of().parseHex(challenge.digest()), digest(user, pin, purpose))) {
            jdbc.update("UPDATE %s SET Attempts_Left = Attempts_Left - 1 WHERE UserID = ?".formatted(purpose.table),
                    user.getUserId());
            return false;
        }

        jdbc.update("UPDATE %s SET Pin_Digest = NULL, Attempts_Left = 0 WHERE UserID = ?".formatted(purpose.table),
                user.getUserId());
        return true;
    }

    private Challenge findChallenge(String userId, Purpose purpose) {
        return jdbc.query("""
                SELECT Pin_Digest, Issued_At, Attempts_Left
                FROM %s WHERE UserID = ?
                """.formatted(purpose.table), (rs, row) -> new Challenge(rs.getString(1),
                    rs.getObject(2, LocalDateTime.class), rs.getInt(3)), userId)
                .stream().findFirst().orElse(null);
    }

    private byte[] digest(User user, String pin, Purpose purpose) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            String prefix = purpose == Purpose.VERIFY ? "verify:" : "";
            return mac.doFinal((prefix + user.getUserId() + ":" + user.getEmail() + ":" + pin)
                    .getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Could not protect reset PIN.", ex);
        }
    }

    private static boolean eligible(User user) {
        return user != null && user.isEmailVerified() && user.getPassword() != null
                && "ACTIVE".equals(user.getAccountStatus());
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private record Challenge(String digest, LocalDateTime issuedAt, int attemptsLeft) {}

    enum Purpose {
        RESET("PASSWORD_RESET_PIN"), VERIFY("EMAIL_VERIFICATION_PIN");

        private final String table;

        Purpose(String table) {
            this.table = table;
        }
    }
}
