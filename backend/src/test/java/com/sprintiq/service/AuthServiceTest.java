package com.sprintiq.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.sprintiq.dto.AuthDtos.*;
import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.OneTimeToken;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.UserRepository;
import com.sprintiq.security.JwtService;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class AuthServiceTest {
    UserRepository users = mock(UserRepository.class);
    AuthenticationManager authManager = mock(AuthenticationManager.class);
    RefreshTokenService refresh = mock(RefreshTokenService.class);
    OneTimeTokenService oneTime = mock(OneTimeTokenService.class);
    EmailService email = mock(EmailService.class);
    BCryptPasswordEncoder enc = new BCryptPasswordEncoder(4);
    JwtService jwt = new JwtService("unit-test-secret-unit-test-secret-0123456789", 10, "sprintiq");
    AuthService svc;

    @BeforeEach void setUp() {
        svc = new AuthService(users, enc, authManager, jwt, refresh, oneTime, email, new RateLimiter(),
                false, 3, 15, 24, 60);
        when(users.save(any(User.class))).thenAnswer(i -> { User u = i.getArgument(0); if (u.getId() == null) u.setId("id1"); return u; });
    }

    private RegisterRequest reg(String role, String pw, String confirm, String mail) {
        return new RegisterRequest("Jane Doe", mail, pw, confirm, role);
    }

    @Test void registersWithBcryptHashAndNoPlaintext() {
        RegisterResponse r = svc.register(reg("TESTER", "Str0ng!Pass", "Str0ng!Pass", "Jane@Example.com"));
        verify(users).save(argThat((User u) -> u.getPasswordHash().startsWith("$2") && !u.getPasswordHash().contains("Str0ng")
                && u.getEmail().equals("jane@example.com") && u.getRole() == Role.TESTER));
        assertEquals("TESTER", r.user().role());
        assertFalse(r.verificationEmailDispatched()); // SMTP not configured -> honest "not sent"
        verify(email, never()).sendVerificationEmail(any(), any(), any());
    }

    @Test void publicAdminRegistrationIsForbidden() {
        ApiException e = assertThrows(ApiException.class, () -> svc.register(reg("ADMIN", "Str0ng!Pass", "Str0ng!Pass", "a@b.com")));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatus());
        verify(users, never()).save(any());
    }

    @Test void unknownRoleRejected() {
        assertThrows(ApiException.class, () -> svc.register(reg("ROOT", "Str0ng!Pass", "Str0ng!Pass", "a@b.com")));
    }

    @Test void passwordMismatchRejected() {
        ApiException e = assertThrows(ApiException.class, () -> svc.register(reg("DEVELOPER", "Str0ng!Pass", "different", "a@b.com")));
        assertTrue(e.getErrors().containsKey("confirmPassword"));
    }

    @Test void duplicateEmailRejected() {
        when(users.existsByEmail("a@b.com")).thenReturn(true);
        ApiException e = assertThrows(ApiException.class, () -> svc.register(reg("DEVELOPER", "Str0ng!Pass", "Str0ng!Pass", "a@b.com")));
        assertEquals(HttpStatus.CONFLICT, e.getStatus());
    }

    @Test void loginFailureIsGenericAndCountsAttempts() {
        User u = new User(); u.setId("u1"); u.setEmail("a@b.com");
        when(authManager.authenticate(any())).thenThrow(new BadCredentialsException("bad"));
        when(users.findByEmail("a@b.com")).thenReturn(Optional.of(u));
        ApiException e = assertThrows(ApiException.class, () -> svc.login(new LoginRequest("a@b.com", "x", false), "1.1.1.1"));
        assertEquals(HttpStatus.UNAUTHORIZED, e.getStatus());
        assertEquals("Invalid email or password.", e.getMessage());
        assertEquals(1, u.getFailedLoginAttempts());
    }

    @Test void accountLocksAfterMaxFailures() {
        User u = new User(); u.setId("u1"); u.setEmail("a@b.com"); u.setFailedLoginAttempts(2);
        when(authManager.authenticate(any())).thenThrow(new BadCredentialsException("bad"));
        when(users.findByEmail("a@b.com")).thenReturn(Optional.of(u));
        assertThrows(ApiException.class, () -> svc.login(new LoginRequest("a@b.com", "x", false), "1.1.1.1"));
        assertNotNull(u.getLockedUntil());
    }

    @Test void rateLimitedAfterRepeatedFailures() {
        when(authManager.authenticate(any())).thenThrow(new BadCredentialsException("bad"));
        when(users.findByEmail(any())).thenReturn(Optional.empty());
        for (int i = 0; i < 3; i++) assertThrows(ApiException.class, () -> svc.login(new LoginRequest("a@b.com", "x", false), "9.9.9.9"));
        ApiException e = assertThrows(ApiException.class, () -> svc.login(new LoginRequest("a@b.com", "x", false), "9.9.9.9"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, e.getStatus());
        assertNotNull(e.getRetryAfterSeconds());
    }

    @Test void successfulLoginReturnsAccessTokenAndStartsSession() {
        User u = new User(); u.setId("u1"); u.setEmail("a@b.com"); u.setFullName("A"); u.setAccountStatus(AccountStatus.ACTIVE);
        when(users.findByEmail("a@b.com")).thenReturn(Optional.of(u));
        when(refresh.startSession("u1", true)).thenReturn(new RefreshTokenService.Issued("raw", Instant.now().plusSeconds(60), true));
        AuthService.LoginResult r = svc.login(new LoginRequest("A@B.com", "pw", true), "1.1.1.1");
        assertNotNull(r.body().accessToken());
        assertEquals("a@b.com", r.body().user().email());
        verify(refresh).startSession("u1", true);
    }

    @Test void unverifiedEmailBlockedWhenRequired() {
        AuthService strict = new AuthService(users, enc, authManager, jwt, refresh, oneTime, email, new RateLimiter(), true, 3, 15, 24, 60);
        User u = new User(); u.setId("u1"); u.setEmail("a@b.com"); u.setEmailVerified(false);
        when(users.findByEmail("a@b.com")).thenReturn(Optional.of(u));
        ApiException e = assertThrows(ApiException.class, () -> strict.login(new LoginRequest("a@b.com", "pw", false), "1.1.1.1"));
        assertEquals("EMAIL_NOT_VERIFIED", e.getCode());
    }

    @Test void forgotPasswordFailsHonestlyWhenSmtpMissing() {
        ApiException e = assertThrows(ApiException.class, () -> svc.forgotPassword("a@b.com", "1.1.1.1"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, e.getStatus());
    }

    @Test void forgotPasswordIsGenericForUnknownEmail() {
        when(email.isConfigured()).thenReturn(true);
        when(users.findByEmail("nobody@x.com")).thenReturn(Optional.empty());
        MessageResponse r = svc.forgotPassword("nobody@x.com", "1.1.1.1");
        assertTrue(r.message().startsWith("If an account exists"));
        verify(email, never()).sendPasswordResetEmail(any(), any(), any());
    }

    @Test void resetPasswordRevokesAllSessionsAndHashesPassword() {
        User u = new User(); u.setId("u1"); u.setEmail("a@b.com");
        when(oneTime.consume("tok", OneTimeToken.Type.PASSWORD_RESET)).thenReturn("u1");
        when(users.findById("u1")).thenReturn(Optional.of(u));
        svc.resetPassword(new ResetPasswordRequest("tok", "N3w!Passw0rd", "N3w!Passw0rd"));
        assertTrue(enc.matches("N3w!Passw0rd", u.getPasswordHash()));
        assertNotNull(u.getTokensValidAfter());
        verify(refresh).revokeAllForUser("u1", "PASSWORD_RESET");
    }
}
