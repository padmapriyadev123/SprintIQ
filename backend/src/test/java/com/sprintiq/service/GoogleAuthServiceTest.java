package com.sprintiq.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.repository.UserRepository;
import com.sprintiq.service.GoogleAuthService.GoogleProfile;
import com.sprintiq.service.OAuthLoginException.Code;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class GoogleAuthServiceTest {
    UserRepository users = mock(UserRepository.class);
    BCryptPasswordEncoder enc = new BCryptPasswordEncoder(4);
    GoogleAuthService svc;

    @BeforeEach void setUp() {
        svc = new GoogleAuthService(users, enc);
        when(users.save(any(User.class))).thenAnswer(i -> { User u = i.getArgument(0); if (u.getId() == null) u.setId("new-id"); return u; });
    }

    private static GoogleProfile profile(String sub, String email, boolean verified) { return new GoogleProfile(sub, email, verified, "Gina Google"); }
    private static Code codeOf(Runnable r) { return assertThrows(OAuthLoginException.class, r::run).getCode(); }

    @Test void newGoogleUserIsCreatedWithSafeDefaults() {
        User u = svc.loginOrRegister(profile("g-1", "Gina@Example.com", true));
        assertEquals("gina@example.com", u.getEmail());
        assertEquals(Role.DEVELOPER, u.getRole());                // never ADMIN
        assertEquals(AccountStatus.ACTIVE, u.getAccountStatus());
        assertTrue(u.isEmailVerified());
        assertEquals("g-1", u.getGoogleSub());
        assertEquals(java.util.List.of("GOOGLE"), u.getAuthProviders());
        assertTrue(u.getPasswordHash().startsWith("$2"));          // random, unknowable BCrypt hash
    }

    @Test void googlePasswordHashIsRandomPerUser() {
        String a = svc.loginOrRegister(profile("g-1", "a@x.com", true)).getPasswordHash();
        String b = svc.loginOrRegister(profile("g-2", "b@x.com", true)).getPasswordHash();
        assertNotEquals(a, b);
    }

    @Test void alreadyLinkedAccountSignsInWithoutChangingRoleOrPassword() {
        User existing = new User(); existing.setId("u1"); existing.setEmail("gina@example.com"); existing.setRole(Role.SCRUM_MASTER);
        existing.setPasswordHash("$2a$keep"); existing.setGoogleSub("g-1"); existing.setAccountStatus(AccountStatus.ACTIVE);
        when(users.findByGoogleSub("g-1")).thenReturn(Optional.of(existing));
        User u = svc.loginOrRegister(profile("g-1", "other-new-email@example.com", true));
        assertSame(existing, u);
        assertEquals(Role.SCRUM_MASTER, u.getRole());
        assertEquals("$2a$keep", u.getPasswordHash());
        verify(users, never()).save(any());
    }

    @Test void disabledLinkedAccountIsRejected() {
        User existing = new User(); existing.setId("u1"); existing.setGoogleSub("g-1"); existing.setAccountStatus(AccountStatus.DISABLED);
        when(users.findByGoogleSub("g-1")).thenReturn(Optional.of(existing));
        assertEquals(Code.ACCOUNT_DISABLED, codeOf(() -> svc.loginOrRegister(profile("g-1", "x@x.com", true))));
    }

    @Test void unverifiedGoogleEmailIsRejected() {
        assertEquals(Code.UNVERIFIED_EMAIL, codeOf(() -> svc.loginOrRegister(profile("g-1", "x@x.com", false))));
        verify(users, never()).save(any());
    }

    @Test void existingEmailPasswordAccountIsNeverAutoLinked() {
        User local = new User(); local.setId("u1"); local.setEmail("victim@example.com");
        when(users.findByEmail("victim@example.com")).thenReturn(Optional.of(local));
        assertEquals(Code.LINK_REQUIRED, codeOf(() -> svc.loginOrRegister(profile("g-attacker", "Victim@Example.com", true))));
        assertNull(local.getGoogleSub());
        verify(users, never()).save(any());
    }

    @Test void duplicateRaceIsHandledAsLinkRequired() {
        when(users.save(any(User.class))).thenThrow(new DuplicateKeyException("dup"));
        assertEquals(Code.LINK_REQUIRED, codeOf(() -> svc.loginOrRegister(profile("g-1", "a@x.com", true))));
    }

    @Test void missingProfileFieldsAreRejected() {
        assertEquals(Code.INVALID_PROFILE, codeOf(() -> svc.loginOrRegister(profile("", "a@x.com", true))));
        assertEquals(Code.INVALID_PROFILE, codeOf(() -> svc.loginOrRegister(profile("g", " ", true))));
    }

    // ---------------- explicit linking by a signed-in user
    private User local(String id, String email) {
        User u = new User(); u.setId(id); u.setEmail(email); u.setRole(Role.TESTER); u.setAccountStatus(AccountStatus.ACTIVE); u.setPasswordHash("$2a$mine");
        when(users.findById(id)).thenReturn(Optional.of(u));
        return u;
    }

    @Test void signedInUserCanLinkGoogleAndKeepsRoleAndPassword() {
        User u = local("u1", "me@example.com");
        svc.link("u1", profile("g-9", "ME@example.com", true));
        assertEquals("g-9", u.getGoogleSub());
        assertTrue(u.getAuthProviders().contains("GOOGLE") && u.getAuthProviders().contains("LOCAL"));
        assertTrue(u.isEmailVerified());                           // same mailbox proven
        assertEquals(Role.TESTER, u.getRole());
        assertEquals("$2a$mine", u.getPasswordHash());
    }

    @Test void linkingGoogleWithDifferentEmailDoesNotVerifyLocalEmail() {
        User u = local("u1", "me@example.com");
        svc.link("u1", profile("g-9", "someone-else@gmail.com", true));
        assertEquals("g-9", u.getGoogleSub());
        assertFalse(u.isEmailVerified());
    }

    @Test void googleAccountAlreadyLinkedToAnotherUserCannotBeLinked() {
        local("u1", "me@example.com");
        User other = new User(); other.setId("u2"); other.setGoogleSub("g-9");
        when(users.findByGoogleSub("g-9")).thenReturn(Optional.of(other));
        assertEquals(Code.ALREADY_LINKED, codeOf(() -> svc.link("u1", profile("g-9", "me@example.com", true))));
    }

    @Test void userAlreadyLinkedToDifferentGoogleAccountIsRejected() {
        User u = local("u1", "me@example.com"); u.setGoogleSub("g-old");
        assertEquals(Code.ALREADY_LINKED, codeOf(() -> svc.link("u1", profile("g-new", "me@example.com", true))));
    }

    @Test void disabledUserCannotLink() {
        User u = local("u1", "me@example.com"); u.setAccountStatus(AccountStatus.DISABLED);
        assertEquals(Code.ACCOUNT_DISABLED, codeOf(() -> svc.link("u1", profile("g-9", "me@example.com", true))));
    }

    @Test void unverifiedGoogleEmailCannotBeLinked() {
        local("u1", "me@example.com");
        assertEquals(Code.UNVERIFIED_EMAIL, codeOf(() -> svc.link("u1", profile("g-9", "me@example.com", false))));
    }
}
