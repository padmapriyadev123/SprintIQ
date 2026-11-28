package com.sprintiq.security;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.repository.*;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Full Spring Security filter-chain tests. Repositories are mocked, so no MongoDB is needed to run them. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityIntegrationTest {
    private static final String SECRET = "unit-test-secret-unit-test-secret-0123456789";

    @Autowired MockMvc mvc;
    @Autowired JwtService jwt;
    @MockBean UserRepository users;
    @MockBean RefreshTokenRepository refreshTokens;
    @MockBean OneTimeTokenRepository oneTimeTokens;
    @MockBean ProjectRepository projects;
    @MockBean TaskRepository tasks;
    @MockBean SprintRepository sprints;
    @MockBean AiPredictionRepository aiPredictions;
    @MockBean OAuthStateRepository oauthStates;
    @MockBean MongoTemplate mongoTemplate;

    private String tokenFor(String id, Role role) {
        User u = new User();
        u.setId(id); u.setEmail(id + "@x.com"); u.setFullName(id); u.setRole(role); u.setAccountStatus(AccountStatus.ACTIVE);
        when(users.findById(id)).thenReturn(Optional.of(u));
        return jwt.generateAccessToken(u);
    }

    private static String signed(String secret, String sub, long expOffsetMs, String roleClaim) {
        var b = Jwts.builder().subject(sub).issuer("sprintiq").issuedAt(new Date(System.currentTimeMillis() - 120_000))
                .expiration(new Date(System.currentTimeMillis() + expOffsetMs));
        if (roleClaim != null) b.claim("role", roleClaim);
        return b.signWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8))).compact();
    }

    @BeforeEach void stubs() {
        when(projects.findAll()).thenReturn(List.of());
        when(users.findAll()).thenReturn(List.of());
    }

    @Test void protectedEndpointWithoutTokenIs401() throws Exception {
        mvc.perform(get("/api/projects")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/tasks")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/sprints")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test void malformedAndForgedTokensAre401() throws Exception {
        mvc.perform(get("/api/projects").header("Authorization", "Bearer garbage")).andExpect(status().isUnauthorized());
        String forged = signed("attacker-secret-attacker-secret-0123456789", "admin", 60_000, null);
        mvc.perform(get("/api/projects").header("Authorization", "Bearer " + forged)).andExpect(status().isUnauthorized());
    }

    @Test void expiredTokenIs401() throws Exception {
        mvc.perform(get("/api/projects").header("Authorization", "Bearer " + signed(SECRET, "admin", -60_000, null)))
                .andExpect(status().isUnauthorized());
    }

    @Test void validTokenReachesProtectedEndpoint() throws Exception {
        mvc.perform(get("/api/projects").header("Authorization", "Bearer " + tokenFor("admin", Role.ADMIN))).andExpect(status().isOk());
    }

    @Test void roleClaimInTokenIsNotTrusted() throws Exception {
        User u = new User(); u.setId("dev1"); u.setEmail("dev1@x.com"); u.setRole(Role.DEVELOPER); u.setAccountStatus(AccountStatus.ACTIVE);
        when(users.findById("dev1")).thenReturn(Optional.of(u));
        mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + signed(SECRET, "dev1", 60_000, "ADMIN")))
                .andExpect(status().isForbidden());
    }

    @Test void disabledAccountTokenIs401() throws Exception {
        User u = new User(); u.setId("gone"); u.setEmail("g@x.com"); u.setRole(Role.ADMIN); u.setAccountStatus(AccountStatus.DISABLED);
        when(users.findById("gone")).thenReturn(Optional.of(u));
        mvc.perform(get("/api/projects").header("Authorization", "Bearer " + jwt.generateAccessToken(u))).andExpect(status().isUnauthorized());
    }

    @Test void adminEndpointsAreAdminOnly() throws Exception {
        mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + tokenFor("d", Role.DEVELOPER))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + tokenFor("po", Role.PRODUCT_OWNER))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + tokenFor("a", Role.ADMIN))).andExpect(status().isOk());
    }

    @Test void onlyAdminAndProductOwnerCanCreateProjects() throws Exception {
        for (Role r : List.of(Role.DEVELOPER, Role.TESTER, Role.SCRUM_MASTER)) {
            mvc.perform(post("/api/projects").header("Authorization", "Bearer " + tokenFor("u-" + r, r))
                    .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"P\"}")).andExpect(status().isForbidden());
        }
    }

    @Test void onlyAdminAndScrumMasterCanCreateSprints() throws Exception {
        for (Role r : List.of(Role.DEVELOPER, Role.TESTER, Role.PRODUCT_OWNER)) {
            mvc.perform(post("/api/sprints").header("Authorization", "Bearer " + tokenFor("s-" + r, r))
                    .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"S\",\"projectId\":\"P1\"}")).andExpect(status().isForbidden());
        }
    }

    @Test void refreshAndLogoutRequireCsrfToken() throws Exception {
        mvc.perform(post("/api/auth/refresh")).andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/logout")).andExpect(status().isForbidden());
    }

    @Test void csrfEndpointIsPublicAndIssuesToken() throws Exception {
        mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.headerName").value("X-XSRF-TOKEN"));
    }

    @Test void refreshWithCsrfButWithoutRefreshCookieIs401() throws Exception {
        mvc.perform(post("/api/auth/refresh").header("X-XSRF-TOKEN", "tok123").cookie(new Cookie("XSRF-TOKEN", "tok123")))
                .andExpect(status().isUnauthorized());
    }

    @Test void publicAdminRegistrationRejected() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Eve\",\"email\":\"eve@x.com\",\"password\":\"Str0ng!Pass\",\"confirmPassword\":\"Str0ng!Pass\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());
    }

    @Test void registrationValidationErrors() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"E\",\"email\":\"not-an-email\",\"password\":\"weak\",\"confirmPassword\":\"weak\",\"role\":\"TESTER\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.password").exists())
                .andExpect(jsonPath("$.errors.name").exists());
    }

    @Test void loginWithUnknownUserIsGeneric401() throws Exception {
        when(users.findByEmail(any())).thenReturn(Optional.empty());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"ghost@x.com\",\"password\":\"Whatever1!\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password."));
    }

    @Test void unknownApiPathRequiresAuth() throws Exception {
        mvc.perform(get("/api/does-not-exist")).andExpect(status().isUnauthorized());
    }

    @Test void aiEndpointsRequireAuthentication() throws Exception {
        mvc.perform(get("/api/ai/projects/P1/risks")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/ai/projects/P1/assistant").contentType(MediaType.APPLICATION_JSON).content("{\"question\":\"x\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test void aiEndpointChecksProjectMembership() throws Exception {
        com.sprintiq.entity.Project pr = new com.sprintiq.entity.Project();
        pr.setId("P1"); pr.setOwnerId("someone-else");
        when(projects.findById("P1")).thenReturn(Optional.of(pr));
        mvc.perform(get("/api/ai/projects/P1/risks").header("Authorization", "Bearer " + tokenFor("outsider", Role.DEVELOPER)))
                .andExpect(status().isForbidden());
    }

    @Test void healthEndpointIsPublicButOtherActuatorEndpointsAreNot() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
    }

    @Test void googleIsDisabledWithoutCredentialsButPasswordLoginStillWorks() throws Exception {
        mvc.perform(get("/api/auth/providers")).andExpect(status().isOk()).andExpect(jsonPath("$.google").value(false));
        mvc.perform(get("/api/oauth2/authorization/google")).andExpect(status().is4xxClientError()); // no oauth filter registered
        mvc.perform(post("/api/auth/google/link/start")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/google/link/start").header("Authorization", "Bearer " + tokenFor("lu", Role.DEVELOPER)))
                .andExpect(status().isServiceUnavailable());
    }
}
