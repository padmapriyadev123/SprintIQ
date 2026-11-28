package com.sprintiq.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/**
 * Short-lived HttpOnly cookies used only during the Google redirect dance.
 * SameSite=Lax (not Strict): the callback is a top-level cross-site navigation from Google and must carry the cookie.
 */
@Component
public class OAuthCookieService {
    public static final String BINDING_COOKIE = "siq_oauth_bind";
    public static final String LINK_INTENT_COOKIE = "siq_link_intent";
    public static final String BINDING_PATH = "/api";
    public static final String LINK_PATH = "/api/oauth2";

    private final boolean secure;

    public OAuthCookieService(@Value("${app.cookie.secure:false}") boolean secure) { this.secure = secure; }

    public void set(HttpServletResponse res, String name, String value, String path, Duration maxAge) {
        res.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(name, value).httpOnly(true).secure(secure)
                .sameSite("Lax").path(path).maxAge(maxAge).build().toString());
    }

    public void clear(HttpServletResponse res, String name, String path) {
        res.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(name, "").httpOnly(true).secure(secure)
                .sameSite("Lax").path(path).maxAge(0).build().toString());
    }

    public String read(HttpServletRequest req, String name) {
        Cookie[] cookies = req.getCookies();
        if (cookies == null) return null;
        for (Cookie c : cookies) if (name.equals(c.getName())) return c.getValue();
        return null;
    }
}
