package com.sprintiq.service;

import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/** Writes the HttpOnly refresh cookie. Scoped to /api/auth so it is never sent with ordinary API calls. */
@Component
public class RefreshCookieService {
    public static final String COOKIE_NAME = "siq_refresh";
    private final boolean secure;
    private final String sameSite;

    public RefreshCookieService(@Value("${app.cookie.secure:false}") boolean secure,
                                @Value("${app.cookie.same-site:Lax}") String sameSite) {
        this.secure = secure;
        this.sameSite = sameSite;
    }

    public void write(HttpServletResponse res, RefreshTokenService.Issued issued) {
        ResponseCookie.ResponseCookieBuilder b = base(issued.rawToken());
        if (issued.persistent()) { // otherwise a browser-session cookie (no Max-Age)
            b.maxAge(Duration.between(Instant.now(), issued.expiresAt()).getSeconds());
        }
        res.addHeader(HttpHeaders.SET_COOKIE, b.build().toString());
    }

    public void clear(HttpServletResponse res) {
        res.addHeader(HttpHeaders.SET_COOKIE, base("").maxAge(0).build().toString());
    }

    private ResponseCookie.ResponseCookieBuilder base(String value) {
        return ResponseCookie.from(COOKIE_NAME, value).httpOnly(true).secure(secure).sameSite(sameSite).path("/api/auth");
    }
}
