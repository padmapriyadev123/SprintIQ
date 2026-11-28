package com.sprintiq.security;

import com.sprintiq.entity.User;
import com.sprintiq.service.GoogleAuthService;
import com.sprintiq.service.GoogleAuthService.GoogleProfile;
import com.sprintiq.service.OAuthLoginException;
import com.sprintiq.service.RefreshCookieService;
import com.sprintiq.service.RefreshTokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

/**
 * After Google has authenticated the user: map the (already validated) ID token to a SprintIQ user, then start a normal
 * SprintIQ session - the SAME refresh-token family + HttpOnly cookie as email/password login. No token is placed in the
 * redirect; the SPA picks the session up through the existing /api/auth/refresh call. Google's own tokens are discarded.
 */
@Component
public class GoogleOAuthSuccessHandler implements AuthenticationSuccessHandler {
    private static final Logger log = LoggerFactory.getLogger(GoogleOAuthSuccessHandler.class);

    private final GoogleAuthService google;
    private final RefreshTokenService refreshTokens;
    private final RefreshCookieService refreshCookies;
    private final OAuthCookieService oauthCookies;
    private final String frontendUrl;

    public GoogleOAuthSuccessHandler(GoogleAuthService google, RefreshTokenService refreshTokens,
                                     RefreshCookieService refreshCookies, OAuthCookieService oauthCookies,
                                     @Value("${app.frontend-url}") String frontendUrl) {
        this.google = google;
        this.refreshTokens = refreshTokens;
        this.refreshCookies = refreshCookies;
        this.oauthCookies = oauthCookies;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest req, HttpServletResponse res, Authentication auth) throws IOException {
        oauthCookies.clear(res, OAuthCookieService.BINDING_COOKIE, OAuthCookieService.BINDING_PATH);
        try {
            if (!(auth instanceof OAuth2AuthenticationToken token) || !(token.getPrincipal() instanceof OidcUser oidc)) {
                throw new OAuthLoginException(OAuthLoginException.Code.SERVER_ERROR);
            }
            GoogleProfile profile = new GoogleProfile(oidc.getSubject(), oidc.getEmail(),
                    Boolean.TRUE.equals(oidc.getEmailVerified()), oidc.getFullName());

            Object linkUserId = req.getAttribute(MongoOAuth2AuthorizationRequestRepository.LINK_USER_ATTR);
            if (linkUserId instanceof String id && !id.isBlank()) {
                google.link(id, profile);
                redirect(res, "status=linked");
                return;
            }
            User user = google.loginOrRegister(profile);
            refreshCookies.write(res, refreshTokens.startSession(user.getId(), true));
            log.info("Google sign-in succeeded for user id {}", user.getId());
            redirect(res, "status=success");
        } catch (OAuthLoginException e) {
            log.warn("Google sign-in rejected: {}", e.getCode());
            redirect(res, "error=" + e.getCode().param);
        } catch (RuntimeException e) {
            log.error("Google sign-in failed: {}", e.getClass().getSimpleName());
            redirect(res, "error=oauth_failed");
        }
    }

    private void redirect(HttpServletResponse res, String query) throws IOException {
        res.sendRedirect(frontendUrl + "/oauth/callback?" + query);
    }
}
