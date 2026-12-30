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
public class NotificationMail {
    private static final Logger LOG = LoggerFactory.getLogger(NotificationMail.class);

    private final ObjectProvider<JavaMailSender> mail;
    private final String sender;
    private final String host;
    private final String frontendUrl;
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(
            2, 2, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(64));

    public NotificationMail(ObjectProvider<JavaMailSender> mail,
            @Value("${app.notification.from:}") String sender,
            @Value("${spring.mail.host:}") String host,
            @Value("${app.frontend.url:http://localhost:5173}") String frontendUrl) {
        this.mail = mail;
        this.sender = sender;
        this.host = host;
        this.frontendUrl = frontendUrl;
    }

    @TransactionalEventListener
    public void queue(NotificationService.NotificationEmailRequested event) {
        if (host.isBlank() || sender.isBlank() || mail.getIfAvailable() == null) {
            LOG.info("Notification email skipped because SMTP is not configured.");
            return;
        }
        try {
            executor.execute(() -> deliver(event));
        } catch (RejectedExecutionException exception) {
            LOG.warn("Notification email queue is unavailable.");
        }
    }

    private void deliver(NotificationService.NotificationEmailRequested event) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom("SkillBridge AI <" + sender.trim() + ">");
        message.setTo(event.email());
        message.setSubject("SkillBridge AI: " + event.title());
        String link = event.link() == null || event.link().isBlank() ? "" :
                "\n\nOpen SkillBridge AI: " + frontendUrl.replaceAll("/$", "") + event.link();

        message.setText(event.message() + link);
        // message.setText(event.message() + link + "\n\nYou can also view this update in your SkillBridge AI notifications.");
        try {
            mail.getObject().send(message);
        } catch (MailException exception) {
            LOG.warn("Notification email delivery failed ({})", exception.getClass().getSimpleName());
        }
    }

    @jakarta.annotation.PreDestroy
    void stop() {
        executor.shutdownNow();
    }
}
