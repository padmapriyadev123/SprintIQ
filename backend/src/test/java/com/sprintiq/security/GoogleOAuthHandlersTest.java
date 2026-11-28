package com.sprintiq.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.service.GoogleAuthService;
import com.sprintiq.service.OAuthLoginException;
import com.sprintiq.service.OAuthLoginException.Code;
import com.sprintiq.service.RefreshCookieService;
import com.sprintiq.service.RefreshTokenService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;

class GoogleOAuthHandlersTest {
    GoogleAuthService google = mock(GoogleAuthService.class);
    RefreshTokenService refreshTokens = mock(RefreshTokenService.class);
    OAuthCookieService oauthCookies = new OAuthCookieService(false);
    GoogleOAuthSuccessHandler success;
    GoogleOAuthFailureHandler failure;

    @BeforeEach void setUp() {
        success = new GoogleOAuthSuccessHandler(google, refreshTokens, new RefreshCookieService(false, "Lax"), oauthCookies, "http://localhost:5173/");
        failure = new GoogleOAuthFailureHandler(oauthCookies, "http://localhost:5173");
        when(refreshTokens.startSession(any(), anyBoolean())).thenReturn(
                new RefreshTokenService.Issued("RAW-REFRESH", Instant.now().plusSeconds(3600), true));
    }

    private static OAuth2AuthenticationToken googleAuth(boolean verified) {
        OidcIdToken id = new OidcIdToken("id-token-value", Instant.now(), Instant.now().plusSeconds(300),
                Map.of("sub", "g-1", "email", "gina@example.com", "email_verified", verified, "name", "Gina G"));
        var user = new DefaultOidcUser(List.of(new SimpleGrantedAuthority("OIDC_USER")), id);
        return new OAuth2AuthenticationToken(user, user.getAuthorities(), "google");
    }

    private static User user() { User u = new User(); u.setId("u1"); u.setRole(Role.DEVELOPER); return u; }

    @Test void successStartsNormalSprintIqSessionAndRedirectsWithoutAnyToken() throws Exception {
        when(google.loginOrRegister(any())).thenReturn(user());
        MockHttpServletResponse res = new MockHttpServletResponse();
        success.onAuthenticationSuccess(new MockHttpServletRequest(), res, googleAuth(true));

        assertEquals("http://localhost:5173/oauth/callback?status=success", res.getRedirectedUrl());
        verify(refreshTokens).startSession("u1", true);          // same rotation/family machinery as password login
        String cookies = String.join("|", res.getHeaders("Set-Cookie"));
        assertTrue(cookies.contains("siq_refresh=RAW-REFRESH") && cookies.contains("HttpOnly") && cookies.contains("Path=/api/auth"));
        assertFalse(res.getRedirectedUrl().contains("RAW-REFRESH") || res.getRedirectedUrl().contains("id-token-value"));
        verify(google).loginOrRegister(argThat(p -> p.sub().equals("g-1") && p.emailVerified()));
    }

    @Test void unverifiedGoogleEmailIsPassedThroughAsUnverified() throws Exception {
        when(google.loginOrRegister(any())).thenThrow(new OAuthLoginException(Code.UNVERIFIED_EMAIL));
        MockHttpServletResponse res = new MockHttpServletResponse();
        success.onAuthenticationSuccess(new MockHttpServletRequest(), res, googleAuth(false));
        assertEquals("http://localhost:5173/oauth/callback?error=unverified_email", res.getRedirectedUrl());
        verify(google).loginOrRegister(argThat(p -> !p.emailVerified()));
        verifyNoInteractions(refreshTokens);                      // no session for rejected logins
        assertTrue(res.getHeaders("Set-Cookie").stream().noneMatch(c -> c.startsWith("siq_refresh=RAW")));
    }

    @Test void disabledAndLinkRequiredMapToErrorCodes() throws Exception {
        for (Code c : List.of(Code.ACCOUNT_DISABLED, Code.LINK_REQUIRED)) {
            when(google.loginOrRegister(any())).thenThrow(new OAuthLoginException(c));
            MockHttpServletResponse res = new MockHttpServletResponse();
            success.onAuthenticationSuccess(new MockHttpServletRequest(), res, googleAuth(true));
            assertEquals("http://localhost:5173/oauth/callback?error=" + c.param, res.getRedirectedUrl());
        }
        verifyNoInteractions(refreshTokens);
    }

    @Test void linkFlowLinksCurrentUserAndDoesNotStartANewSession() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setAttribute(MongoOAuth2AuthorizationRequestRepository.LINK_USER_ATTR, "u1");
        MockHttpServletResponse res = new MockHttpServletResponse();
        success.onAuthenticationSuccess(req, res, googleAuth(true));
        assertEquals("http://localhost:5173/oauth/callback?status=linked", res.getRedirectedUrl());
        verify(google).link(eq("u1"), any());
        verify(google, never()).loginOrRegister(any());
        verifyNoInteractions(refreshTokens);
    }

    @Test void unexpectedErrorsNeverLeakDetails() throws Exception {
        when(google.loginOrRegister(any())).thenThrow(new IllegalStateException("mongo password=hunter2"));
        MockHttpServletResponse res = new MockHttpServletResponse();
        success.onAuthenticationSuccess(new MockHttpServletRequest(), res, googleAuth(true));
        assertEquals("http://localhost:5173/oauth/callback?error=oauth_failed", res.getRedirectedUrl());
    }

    @Test void failureHandlerMapsCancelAndEverythingElse() throws Exception {
        MockHttpServletResponse cancelled = new MockHttpServletResponse();
        failure.onAuthenticationFailure(new MockHttpServletRequest(), cancelled, new OAuth2AuthenticationException(new OAuth2Error("access_denied")));
        assertEquals("http://localhost:5173/oauth/callback?error=cancelled", cancelled.getRedirectedUrl());

        MockHttpServletResponse invalid = new MockHttpServletResponse();
        failure.onAuthenticationFailure(new MockHttpServletRequest(), invalid, new OAuth2AuthenticationException(new OAuth2Error("authorization_request_not_found")));
        assertEquals("http://localhost:5173/oauth/callback?error=oauth_failed", invalid.getRedirectedUrl());
    }
}
