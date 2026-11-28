package com.sprintiq.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.stereotype.Component;

/** Invalid state / bad code / user pressed "Cancel" on Google's screen. Only a short error code reaches the browser. */
@Component
public class GoogleOAuthFailureHandler implements AuthenticationFailureHandler {
    private static final Logger log = LoggerFactory.getLogger(GoogleOAuthFailureHandler.class);
    private final OAuthCookieService cookies;
    private final String frontendUrl;

    public GoogleOAuthFailureHandler(OAuthCookieService cookies, @Value("${app.frontend-url}") String frontendUrl) {
        this.cookies = cookies;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @Override
    public void onAuthenticationFailure(HttpServletRequest req, HttpServletResponse res, AuthenticationException ex) throws IOException {
        cookies.clear(res, OAuthCookieService.BINDING_COOKIE, OAuthCookieService.BINDING_PATH);
        String code = ex instanceof OAuth2AuthenticationException oe ? oe.getError().getErrorCode() : "unknown";
        log.warn("Google OAuth callback rejected: {}", code);
        String param = "access_denied".equals(code) ? "cancelled" : "oauth_failed";
        res.sendRedirect(frontendUrl + "/oauth/callback?error=" + param);
    }
}
