package com.skillbridge.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@Component
public class PasswordResetMail {
    private static final Logger LOG = LoggerFactory.getLogger(PasswordResetMail.class);

    private final ObjectProvider<JavaMailSender> mail;
    private final String sender;
    private final String host;
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(
            2, 2, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(32));

    public PasswordResetMail(ObjectProvider<JavaMailSender> mail,
            @Value("${app.password-reset.from}") String sender,
            @Value("${spring.mail.host}") String host) {
        this.mail = mail;
        this.sender = sender;
        this.host = host;
    }

    public boolean isConfigured() {
        return !host.isBlank() && !sender.isBlank() && mail.getIfAvailable() != null;
    }

    @TransactionalEventListener
    public void queue(PinRequested event) {
        try {
            executor.execute(() -> deliver(event));
        } catch (RejectedExecutionException ex) {
            LOG.warn("Password reset email queue is unavailable.");
        }
    }

    private void deliver(PinRequested event) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom("SkillBridge AI <" + sender.trim() + ">");
        message.setTo(event.email);
        message.setSubject(event.verification ? "SkillBridge AI Email Verification Code" : "SkillBridge AI Password Reset PIN");
        String instruction = event.verification ? "Your email verification code is " : "Your password reset PIN is ";
        message.setText(instruction + event.pin + ".\n\n"
                + "It expires in " + PasswordResetService.PIN_MINUTES + " minutes. "
                + "\n\nIf you did not request this code, you can ignore this email.");
        try {
            mail.getObject().send(message);
        } catch (MailException ex) {
            LOG.warn("Password reset email delivery failed ({})", ex.getClass().getSimpleName());
        }
    }

    @jakarta.annotation.PreDestroy
    void stop() {
        executor.shutdownNow();
    }

    static final class PinRequested {
        private final String email;
        private final String pin;
        private final boolean verification;

        PinRequested(String email, String pin, boolean verification) {
            this.email = email;
            this.pin = pin;
            this.verification = verification;
        }
    }
}
