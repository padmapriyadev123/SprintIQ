package com.sprintiq.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.OAuthState;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.repository.*;
import jakarta.servlet.http.Cookie;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** Real Spring Security OAuth2 filter chain with Google enabled (static Google endpoints - no network needed). */
@SpringBootTest(properties = {"app.oauth.google.client-id=test-client-id", "app.oauth.google.client-secret=test-secret",
        "app.oauth.public-base-url=http://localhost:5173"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class GoogleOAuthFlowIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JwtService jwt;
    @MockBean OAuthStateRepository states;
    @MockBean UserRepository users;
    @MockBean RefreshTokenRepository refreshTokens;
    @MockBean OneTimeTokenRepository oneTimeTokens;
    @MockBean ProjectRepository projects;
    @MockBean TaskRepository tasks;
    @MockBean SprintRepository sprints;
    @MockBean AiPredictionRepository aiPredictions;
    @MockBean MongoTemplate mongoTemplate;

    private record Started(OAuthState saved, String bindingCookie, String location) {}

    private Started startFlow() throws Exception {
        MvcResult r = mvc.perform(get("/api/oauth2/authorization/google")).andExpect(status().is3xxRedirection()).andReturn();
        ArgumentCaptor<OAuthState> cap = ArgumentCaptor.forClass(OAuthState.class);
        verify(states, atLeastOnce()).save(cap.capture());
        String cookie = r.getResponse().getHeaders("Set-Cookie").stream().filter(c -> c.startsWith("siq_oauth_bind=")).findFirst().orElseThrow();
        return new Started(cap.getValue(), cookie.split(";")[0].split("=", 2)[1], r.getResponse().getHeader("Location"));
    }

    @Test void providersEndpointReportsGoogleEnabled() throws Exception {
        mvc.perform(get("/api/auth/providers")).andExpect(status().isOk()).andExpect(jsonPath("$.google").value(true));
    }

    @Test void startRedirectsToGoogleWithStatePkceNonceAndBindingCookie() throws Exception {
        Started s = startFlow();
        assertTrue(s.location().startsWith("https://accounts.google.com/o/oauth2/v2/auth"), s.location());
        for (String part : new String[]{"client_id=test-client-id", "response_type=code", "state=", "nonce=", "code_challenge=",
                "code_challenge_method=S256", "prompt=select_account", "/api/login/oauth2/code/google"}) {
            assertTrue(s.location().contains(part), "missing " + part + " in " + s.location());
        }
        assertFalse(s.location().contains("client_secret"));
        assertNotNull(s.saved().getState());
        assertTrue(s.saved().getAttributes().containsKey("code_verifier"));
    }

    @Test void callbackWithUnknownStateRedirectsToFrontendWithGenericError() throws Exception {
        when(states.findById(any())).thenReturn(Optional.empty());
        mvc.perform(get("/api/login/oauth2/code/google").param("code", "x").param("state", "forged"))
                .andExpect(status().is3xxRedirection())
                .andExpect(header().string("Location", "http://localhost:5173/oauth/callback?error=oauth_failed"));
    }

    @Test void callbackWithoutTheBrowserBindingCookieIsRejected() throws Exception {
        Started s = startFlow();
        when(states.findById(s.saved().getState())).thenReturn(Optional.of(s.saved()));
        mvc.perform(get("/api/login/oauth2/code/google").param("code", "x").param("state", s.saved().getState()))
                .andExpect(header().string("Location", "http://localhost:5173/oauth/callback?error=oauth_failed"));
    }

    @Test void userCancellingOnGoogleIsReportedAsCancelled() throws Exception {
        Started s = startFlow();
        when(states.findById(s.saved().getState())).thenReturn(Optional.of(s.saved()));
        mvc.perform(get("/api/login/oauth2/code/google").param("error", "access_denied").param("state", s.saved().getState())
                        .cookie(new Cookie("siq_oauth_bind", s.bindingCookie())))
                .andExpect(header().string("Location", "http://localhost:5173/oauth/callback?error=cancelled"));
        verify(states).deleteById(s.saved().getState()); // state is single-use
    }

    @Test void linkStartIssuesIntentCookieOnlyToSignedInUsers() throws Exception {
        mvc.perform(post("/api/auth/google/link/start")).andExpect(status().isUnauthorized());
        User u = new User(); u.setId("lu"); u.setEmail("lu@x.com"); u.setRole(Role.DEVELOPER); u.setAccountStatus(AccountStatus.ACTIVE);
        when(users.findById("lu")).thenReturn(Optional.of(u));
        MvcResult r = mvc.perform(post("/api/auth/google/link/start").header("Authorization", "Bearer " + jwt.generateAccessToken(u)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.authorizationUrl").value("/api/oauth2/authorization/google")).andReturn();
        String cookie = String.join("|", r.getResponse().getHeaders("Set-Cookie"));
        assertTrue(cookie.contains("siq_link_intent=") && cookie.contains("HttpOnly") && cookie.contains("Path=/api/oauth2"));
    }

    @Test void invalidLinkIntentRefusesToStartTheFlow() throws Exception {
        mvc.perform(get("/api/oauth2/authorization/google").cookie(new Cookie("siq_link_intent", "forged-intent")))
                .andExpect(status().is4xxClientError());
    }
}
