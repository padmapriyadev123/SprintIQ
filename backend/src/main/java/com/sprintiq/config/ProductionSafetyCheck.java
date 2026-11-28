package com.sprintiq.config;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Active only with SPRING_PROFILES_ACTIVE=prod. Refuses to start with an unsafe configuration instead of running
 * "mostly secure". Messages name the setting, never its value.
 */
@Component
@Profile("prod")
public class ProductionSafetyCheck {

    public ProductionSafetyCheck(@Value("${app.jwt.secret:}") String jwtSecret,
                                 @Value("${app.cookie.secure:false}") boolean cookieSecure,
                                 @Value("${app.cookie.same-site:Lax}") String sameSite,
                                 @Value("${spring.data.mongodb.uri:}") String mongoUri,
                                 @Value("${app.frontend-url:}") String frontendUrl,
                                 @Value("${app.oauth.public-base-url:}") String oauthBaseUrl,
                                 @Value("${app.cors.allowed-origins:}") String corsOrigins) {
        List<String> problems = problems(jwtSecret, cookieSecure, sameSite, mongoUri, frontendUrl, oauthBaseUrl, corsOrigins);
        if (!problems.isEmpty()) {
            throw new IllegalStateException("Unsafe production configuration:\n - " + String.join("\n - ", problems));
        }
    }

    public static List<String> problems(String jwtSecret, boolean cookieSecure, String sameSite, String mongoUri,
                                        String frontendUrl, String oauthBaseUrl, String corsOrigins) {
        List<String> p = new ArrayList<>();
        if (jwtSecret == null || jwtSecret.length() < 32 || jwtSecret.chars().distinct().count() < 8) {
            p.add("JWT_SECRET must be a random string of at least 32 characters.");
        }
        if (!cookieSecure) p.add("COOKIE_SECURE must be true (cookies must only travel over HTTPS).");
        String ss = sameSite == null ? "" : sameSite.toLowerCase(Locale.ROOT);
        if (!List.of("lax", "strict", "none").contains(ss)) p.add("COOKIE_SAME_SITE must be Lax, Strict or None.");
        if (mongoUri == null || mongoUri.isBlank() || mongoUri.contains("localhost") || mongoUri.contains("127.0.0.1")) {
            p.add("MONGODB_URI must point to your MongoDB Atlas cluster, not localhost.");
        }
        if (!isHttps(frontendUrl)) p.add("FRONTEND_URL must be an https:// URL (it is used in email links and OAuth redirects).");
        if (!isHttps(oauthBaseUrl)) p.add("OAUTH_PUBLIC_BASE_URL must be an https:// URL.");
        if (corsOrigins == null || corsOrigins.isBlank()) {
            p.add("FRONTEND_ALLOWED_ORIGINS must list your deployed frontend origin.");
        } else {
            for (String o : corsOrigins.split(",")) {
                String t = o.trim();
                if (t.equals("*") || !isHttps(t) || t.contains("localhost") || t.contains("127.0.0.1")) {
                    p.add("FRONTEND_ALLOWED_ORIGINS must contain only explicit https:// origins (no *, no localhost).");
                    break;
                }
            }
        }
        return p;
    }

    private static boolean isHttps(String url) {
        return url != null && url.startsWith("https://") && !url.contains("localhost") && !url.contains("127.0.0.1");
    }
}
