package com.skillbridge.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import jakarta.mail.MessagingException;
import java.nio.charset.StandardCharsets;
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
        try {
            var message = mail.getObject().createMimeMessage();
            var helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            String title = event.title() == null || event.title().isBlank()
                    ? "Account update" : event.title().strip();
            String body = event.message() == null || event.message().isBlank()
                    ? "There is a new update in your SkillBridge AI account." : event.message().strip();
            String link = appLink(event.link());
            helper.setFrom("SkillBridge AI <" + sender.trim() + ">");
            helper.setTo(event.email());
            helper.setSubject("SkillBridge AI | " + title);
            helper.setText(plainText(title, body, link), htmlText(title, body, link));
            mail.getObject().send(message);
        } catch (MailException | MessagingException exception) {
            LOG.warn("Notification email delivery failed ({})", exception.getClass().getSimpleName());
        }
    }

    private String plainText(String title, String body, String link) {
        StringBuilder text = new StringBuilder("SkillBridge AI\n\n")
                .append(title).append("\n\n").append(body).append("\n");
        if (link != null) text.append("\nView this update: ").append(link).append("\n");
        return text.append("\nYou can also find this update in the Notifications panel after signing in.\n\n")
                .append("This is an automated message from SkillBridge AI. Please do not reply to this email.")
                .toString();
    }

    private String htmlText(String title, String body, String link) {
        String safeTitle = escapeHtml(title);
        String safeBody = escapeHtml(body).replace("\r\n", "\n").replace("\n", "<br>");
        String action = link == null ? "" : "<p style=\"margin:24px 0\"><a href=\"" + escapeHtml(link)
                + "\" style=\"display:inline-block;padding:12px 20px;border-radius:8px;background:#116b55;"
                + "color:#fff;text-decoration:none;font-weight:700\">View update</a></p>";
        return """
                <!doctype html>
                <html lang="en">
                  <body style="margin:0;padding:32px 12px;background:#f2f6f5;font-family:Arial,Helvetica,sans-serif;color:#183047">
                    <div style="max-width:600px;margin:0 auto;border:1px solid #d9e5e1;border-radius:12px;background:#fff;overflow:hidden">
                      <div style="padding:20px 28px;background:#10483d;color:#fff;font-size:18px;font-weight:700">SkillBridge AI</div>
                      <div style="padding:28px">
                        <p style="margin:0 0 8px;color:#13715b;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Account notification</p>
                        <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3">%s</h1>
                        <p style="margin:0;font-size:16px;line-height:1.65">%s</p>
                        %s
                        <p style="margin:24px 0 0;color:#5d7180;font-size:13px;line-height:1.5">You can also find this update in the Notifications panel after signing in.</p>
                      </div>
                      <div style="padding:16px 28px;border-top:1px solid #e5ece9;color:#63746f;font-size:12px;line-height:1.5">This is an automated message from SkillBridge AI. Please do not reply to this email.</div>
                    </div>
                  </body>
                </html>
                """.formatted(safeTitle, safeBody, action);
    }

    private String appLink(String path) {
        if (path == null || path.isBlank() || !path.startsWith("/") || path.startsWith("//")) return null;
        return frontendUrl.replaceAll("/$", "") + path;
    }

    private static String escapeHtml(String value) {
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&#39;");
    }

    @jakarta.annotation.PreDestroy
    void stop() {
        executor.shutdownNow();
    }
}
