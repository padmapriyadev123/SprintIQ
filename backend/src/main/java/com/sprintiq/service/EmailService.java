package com.sprintiq.service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

/**
 * Real SMTP delivery. When SMTP is not configured nothing is sent and callers are told so via isConfigured().
 * Raw tokens, passwords and full message bodies are never logged.
 */
@Service
public class EmailService {
    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final String smtpHost;
    private final String from;
    private final String frontendUrl;
    private final String brevoApiKey;
    private final RestClient brevo;

    public EmailService(ObjectProvider<JavaMailSender> mailSender,
                        @Value("${spring.mail.host:}") String smtpHost,
                        @Value("${app.mail.from:}") String from,
                        @Value("${app.mail.brevo-api-key:}") String brevoApiKey,
                        @Value("${app.frontend-url}") String frontendUrl) {
        this.mailSender = mailSender;
        this.smtpHost = smtpHost;
        this.from = from;
        this.brevoApiKey = brevoApiKey;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(10000);
        this.brevo = RestClient.builder().baseUrl("https://api.brevo.com").requestFactory(factory).build();
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    private boolean useHttpApi() { return StringUtils.hasText(brevoApiKey); }

    /** True when a delivery channel is configured: Brevo HTTPS API (works where SMTP ports are blocked) or classic SMTP. */
    public boolean isConfigured() {
        if (!StringUtils.hasText(from)) return false;
        return useHttpApi() || (StringUtils.hasText(smtpHost) && mailSender.getIfAvailable() != null);
    }

    @Async
    public void sendVerificationEmail(String to, String name, String rawToken) {
        String link = frontendUrl + "/verify-email?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        send(to, "Verify your SprintIQ email address",
                "Hi " + safe(name) + ",\n\nWelcome to SprintIQ! Please confirm your email address by opening this link:\n\n"
                        + link + "\n\nThe link expires in 24 hours and can be used once. If you didn't create an account, you can ignore this email.\n\n- SprintIQ");
    }

    @Async
    public void sendPasswordResetEmail(String to, String name, String rawToken) {
        String link = frontendUrl + "/reset-password?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        send(to, "Reset your SprintIQ password",
                "Hi " + safe(name) + ",\n\nWe received a request to reset your SprintIQ password. Open this link to choose a new one:\n\n"
                        + link + "\n\nThe link expires in 60 minutes and can be used once. If you didn't request this, you can safely ignore this email - your password won't change.\n\n- SprintIQ");
    }

    private void send(String to, String subject, String text) {
        if (!isConfigured()) {
            log.warn("Email not sent: no delivery channel configured (set BREVO_API_KEY or SMTP_HOST, plus MAIL_FROM).");
            return;
        }
        if (useHttpApi()) {
            try {
                brevo.post().uri("/v3/smtp/email").header("api-key", brevoApiKey).contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of("sender", Map.of("name", "SprintIQ", "email", from),
                                "to", List.of(Map.of("email", to)), "subject", subject, "textContent", text))
                        .retrieve().toBodilessEntity();
            } catch (Exception e) {
                log.error("Failed to send email via HTTPS API ({}): {}", subject, e.getClass().getSimpleName());
            }
            return;
        }
        JavaMailSender sender = mailSender.getIfAvailable();
        try {
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(from);
            m.setTo(to);
            m.setSubject(subject);
            m.setText(text);
            sender.send(m);
        } catch (Exception e) {
            log.error("Failed to send email ({}): {}", subject, e.getClass().getSimpleName());
        }
    }

    private static String safe(String name) {
        return name == null ? "there" : name.replaceAll("[\\r\\n]", " ");
    }
}
