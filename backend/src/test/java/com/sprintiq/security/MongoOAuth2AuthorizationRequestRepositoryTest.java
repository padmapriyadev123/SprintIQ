package com.sprintiq.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

import com.sprintiq.entity.OAuthState;
import com.sprintiq.repository.OAuthStateRepository;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;

class MongoOAuth2AuthorizationRequestRepositoryTest {
    Map<String, OAuthState> db = new HashMap<>();
    OAuthStateRepository states = mock(OAuthStateRepository.class);
    MongoOAuth2AuthorizationRequestRepository repo;

    @BeforeEach void setUp() {
        when(states.save(any(OAuthState.class))).thenAnswer(i -> { OAuthState s = i.getArgument(0); db.put(s.getState(), s); return s; });
        when(states.findById(anyString())).thenAnswer(i -> Optional.ofNullable(db.get(i.<String>getArgument(0))));
        doAnswer(i -> db.remove(i.<String>getArgument(0))).when(states).deleteById(anyString());
        repo = new MongoOAuth2AuthorizationRequestRepository(states, new OAuthCookieService(false));
    }

    private OAuth2AuthorizationRequest authRequest(String state) {
        return OAuth2AuthorizationRequest.authorizationCode().authorizationUri("https://accounts.google.com/o/oauth2/v2/auth")
                .clientId("cid").redirectUri("http://localhost:5173/api/login/oauth2/code/google").scope("openid", "email").state(state)
                .additionalParameters(Map.of("nonce", "hashed-nonce", "code_challenge", "abc"))
                .attributes(Map.of("registration_id", "google", "nonce", "raw-nonce", "code_verifier", "ver"))
                .authorizationRequestUri("https://accounts.google.com/o/oauth2/v2/auth?state=" + state).build();
    }

    private String bindingFrom(MockHttpServletResponse res) {
        String header = res.getHeader("Set-Cookie");
        assertNotNull(header);
        assertTrue(header.contains("HttpOnly") && header.contains("SameSite=Lax"));
        return header.split(";")[0].split("=", 2)[1];
    }

    private MockHttpServletRequest callback(String state, String binding) {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/login/oauth2/code/google");
        req.setParameter("state", state);
        if (binding != null) req.setCookies(new Cookie(OAuthCookieService.BINDING_COOKIE, binding));
        return req;
    }

    @Test void roundTripRestoresPkceAndNonceAndIsSingleUse() {
        MockHttpServletResponse res = new MockHttpServletResponse();
        repo.saveAuthorizationRequest(authRequest("st-1"), new MockHttpServletRequest(), res);
        String binding = bindingFrom(res);
        assertFalse(db.get("st-1").getBindingHash().contains(binding)); // only a hash is stored

        OAuth2AuthorizationRequest restored = repo.removeAuthorizationRequest(callback("st-1", binding), new MockHttpServletResponse());
        assertNotNull(restored);
        assertEquals("raw-nonce", restored.getAttribute("nonce"));
        assertEquals("ver", restored.getAttribute("code_verifier"));
        assertEquals("google", restored.getAttribute("registration_id"));
        assertNull(repo.removeAuthorizationRequest(callback("st-1", binding), new MockHttpServletResponse())); // replay rejected
    }

    @Test void stateWithoutMatchingBrowserCookieIsRejected_loginCsrf() {
        MockHttpServletResponse res = new MockHttpServletResponse();
        repo.saveAuthorizationRequest(authRequest("st-2"), new MockHttpServletRequest(), res);
        assertNull(repo.loadAuthorizationRequest(callback("st-2", null)));
        assertNull(repo.loadAuthorizationRequest(callback("st-2", "attacker-cookie")));
        assertNotNull(repo.loadAuthorizationRequest(callback("st-2", bindingFrom(res))));
    }

    @Test void unknownOrExpiredStateIsRejected() {
        MockHttpServletResponse res = new MockHttpServletResponse();
        repo.saveAuthorizationRequest(authRequest("st-3"), new MockHttpServletRequest(), res);
        String binding = bindingFrom(res);
        assertNull(repo.loadAuthorizationRequest(callback("other", binding)));
        db.get("st-3").setExpiresAt(Instant.now().minusSeconds(1));
        assertNull(repo.loadAuthorizationRequest(callback("st-3", binding)));
        assertNull(repo.loadAuthorizationRequest(new MockHttpServletRequest())); // no state at all
    }

    @Test void linkIntentUserIsCarriedToTheCallbackRequest() {
        MockHttpServletRequest start = new MockHttpServletRequest();
        start.setAttribute(MongoOAuth2AuthorizationRequestRepository.PENDING_LINK_USER_ATTR, "user-42");
        MockHttpServletResponse res = new MockHttpServletResponse();
        repo.saveAuthorizationRequest(authRequest("st-4"), start, res);
        MockHttpServletRequest cb = callback("st-4", bindingFrom(res));
        assertNotNull(repo.removeAuthorizationRequest(cb, new MockHttpServletResponse()));
        assertEquals("user-42", cb.getAttribute(MongoOAuth2AuthorizationRequestRepository.LINK_USER_ATTR));
    }
}
