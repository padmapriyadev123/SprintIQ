package com.sprintiq.service;

import com.sprintiq.dto.AuthDtos.*;
import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.OneTimeToken;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.UserRepository;
import com.sprintiq.security.JwtService;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Locale;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    /** Roles a visitor may pick when registering publicly. ADMIN is deliberately absent. */
    public static final Set<Role> PUBLIC_ROLES = EnumSet.of(Role.PRODUCT_OWNER, Role.SCRUM_MASTER, Role.DEVELOPER, Role.TESTER);
    private static final String GENERIC_LOGIN_FAILURE = "Invalid email or password.";
    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);
    private static final Duration HOUR = Duration.ofHours(1);

    public record LoginResult(AuthResponse body, RefreshTokenService.Issued refresh) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final AuthenticationManager authManager;
    private final JwtService jwt;
    private final RefreshTokenService refreshTokens;
    private final OneTimeTokenService oneTime;
    private final EmailService email;
    private final RateLimiter limiter;
    private final boolean requireVerification;
    private final int maxFailedLogins;
    private final Duration lockout;
    private final Duration verifyTtl;
    private final Duration resetTtl;

    public AuthService(UserRepository users, PasswordEncoder encoder, AuthenticationManager authManager, JwtService jwt,
                       RefreshTokenService refreshTokens, OneTimeTokenService oneTime, EmailService email, RateLimiter limiter,
                       @Value("${app.auth.require-email-verification:false}") boolean requireVerification,
                       @Value("${app.auth.max-failed-logins:5}") int maxFailedLogins,
                       @Value("${app.auth.lockout-minutes:15}") long lockoutMinutes,
                       @Value("${app.auth.verification-token-hours:24}") long verifyHours,
                       @Value("${app.auth.reset-token-minutes:60}") long resetMinutes) {
        this.users = users; this.encoder = encoder; this.authManager = authManager; this.jwt = jwt;
        this.refreshTokens = refreshTokens; this.oneTime = oneTime; this.email = email; this.limiter = limiter;
        this.requireVerification = requireVerification; this.maxFailedLogins = maxFailedLogins;
        this.lockout = Duration.ofMinutes(lockoutMinutes);
        this.verifyTtl = Duration.ofHours(verifyHours);
        this.resetTtl = Duration.ofMinutes(resetMinutes);
    }

    // ------------------------------------------------------------------ registration
    public RegisterResponse register(RegisterRequest req) {
        Role role = parsePublicRole(req.role());
        if (!req.password().equals(req.confirmPassword())) {
            throw ApiException.fieldError("confirmPassword", "Passwords do not match.");
        }
        String normalizedEmail = normalizeEmail(req.email());
        if (users.existsByEmail(normalizedEmail)) {
            throw ApiException.conflict("An account with this email already exists.");
        }
        User u = new User();
        u.setFullName(cleanName(req.name()));
        u.setEmail(normalizedEmail);
        u.setPasswordHash(encoder.encode(req.password()));
        u.setRole(role);                       // never taken from anywhere but the validated public-role set
        u.setAccountStatus(AccountStatus.ACTIVE);
        u.setEmailVerified(false);
        try {
            u = users.save(u);
        } catch (DuplicateKeyException e) {   // race against the unique email index
            throw ApiException.conflict("An account with this email already exists.");
        }

        boolean dispatched = false;
        if (email.isConfigured()) {
            email.sendVerificationEmail(u.getEmail(), u.getFullName(), oneTime.issue(u.getId(), OneTimeToken.Type.EMAIL_VERIFICATION, verifyTtl));
            dispatched = true;
        }
        String msg = dispatched
                ? "Account created. Check your email to verify your address."
                : "Account created. Email delivery is not configured on this server, so no verification email was sent.";
        return new RegisterResponse(msg, UserResponse.from(u), dispatched);
    }

    // ------------------------------------------------------------------ login
    public LoginResult login(LoginRequest req, String clientIp) {
        String emailKey = "login:email:" + normalizeEmail(req.email());
        String ipKey = "login:ip:" + clientIp;
        if (limiter.count(emailKey, LOGIN_WINDOW) >= maxFailedLogins || limiter.count(ipKey, LOGIN_WINDOW) >= maxFailedLogins * 6) {
            long wait = Math.max(limiter.retryAfterSeconds(emailKey, LOGIN_WINDOW), 1);
            throw ApiException.tooMany("Too many failed sign-in attempts. Please try again later.", wait);
        }

        String normalizedEmail = normalizeEmail(req.email());
        try {
            authManager.authenticate(new UsernamePasswordAuthenticationToken(normalizedEmail, req.password()));
        } catch (AuthenticationException e) {
            limiter.record(emailKey);
            limiter.record(ipKey);
            if (e instanceof BadCredentialsException) registerFailedAttempt(normalizedEmail);
            // Same message for unknown email, wrong password, disabled and locked accounts.
            throw ApiException.unauthorized(GENERIC_LOGIN_FAILURE);
        }

        User u = users.findByEmail(normalizedEmail).orElseThrow(() -> ApiException.unauthorized(GENERIC_LOGIN_FAILURE));
        if (requireVerification && !u.isEmailVerified()) {
            throw ApiException.withCode(HttpStatus.FORBIDDEN, "Please verify your email address before signing in.", "EMAIL_NOT_VERIFIED");
        }
        limiter.clear(emailKey);
        if (u.getFailedLoginAttempts() != 0 || u.getLockedUntil() != null) {
            u.setFailedLoginAttempts(0);
            u.setLockedUntil(null);
            users.save(u);
        }
        boolean persistent = Boolean.TRUE.equals(req.rememberMe());
        RefreshTokenService.Issued refresh = refreshTokens.startSession(u.getId(), persistent);
        return new LoginResult(authResponse(u), refresh);
    }

    private void registerFailedAttempt(String normalizedEmail) {
        users.findByEmail(normalizedEmail).ifPresent(u -> {
            int attempts = u.getFailedLoginAttempts() + 1;
            if (attempts >= maxFailedLogins) {
                u.setLockedUntil(Instant.now().plus(lockout));
                u.setFailedLoginAttempts(0);
                log.warn("Account temporarily locked after repeated failed sign-ins (user id {})", u.getId());
            } else {
                u.setFailedLoginAttempts(attempts);
            }
            users.save(u);
        });
    }

    // ------------------------------------------------------------------ refresh / logout / me
    public LoginResult refresh(String rawRefreshToken) {
        RefreshTokenService.Rotation r = refreshTokens.rotate(rawRefreshToken);
        User u = users.findById(r.userId()).orElse(null);
        if (u == null || u.getAccountStatus() != AccountStatus.ACTIVE) {
            refreshTokens.revokeAllForUser(r.userId(), "ACCOUNT_INACTIVE");
            throw ApiException.unauthorized("Session expired. Please sign in again.");
        }
        return new LoginResult(authResponse(u), r.issued());
    }

    public void logout(String rawRefreshToken) { refreshTokens.revokeSessionOf(rawRefreshToken); }

    public UserResponse me(String userId) {
        return users.findById(userId).map(UserResponse::from).orElseThrow(() -> ApiException.unauthorized("Authentication required."));
    }

    // ------------------------------------------------------------------ email verification
    public MessageResponse verifyEmail(String rawToken) {
        String userId = oneTime.consume(rawToken, OneTimeToken.Type.EMAIL_VERIFICATION);
        users.findById(userId).ifPresent(u -> {
            u.setEmailVerified(true);
            u.setUpdatedAt(Instant.now());
            users.save(u);
        });
        return new MessageResponse("Email verified. You can now sign in.");
    }

    public MessageResponse resendVerification(String rawEmail, String clientIp) {
        MessageResponse generic = new MessageResponse("If that account exists and is not yet verified, a new verification email has been sent.");
        String e = normalizeEmail(rawEmail);
        if (!limiter.tryAcquire("resend:ip:" + clientIp, 10, HOUR) || !limiter.tryAcquire("resend:email:" + e, 3, HOUR)) {
            throw ApiException.tooMany("Too many requests. Please try again later.", limiter.retryAfterSeconds("resend:email:" + e, HOUR));
        }
        requireEmailConfigured();
        users.findByEmail(e).filter(u -> !u.isEmailVerified() && u.getAccountStatus() == AccountStatus.ACTIVE).ifPresent(u ->
                email.sendVerificationEmail(u.getEmail(), u.getFullName(), oneTime.issue(u.getId(), OneTimeToken.Type.EMAIL_VERIFICATION, verifyTtl)));
        return generic;
    }

    // ------------------------------------------------------------------ password recovery
    public MessageResponse forgotPassword(String rawEmail, String clientIp) {
        MessageResponse generic = new MessageResponse("If an account exists for that email, a password reset link has been sent.");
        String e = normalizeEmail(rawEmail);
        if (!limiter.tryAcquire("forgot:ip:" + clientIp, 10, HOUR) || !limiter.tryAcquire("forgot:email:" + e, 3, HOUR)) {
            throw ApiException.tooMany("Too many requests. Please try again later.", limiter.retryAfterSeconds("forgot:email:" + e, HOUR));
        }
        requireEmailConfigured();
        users.findByEmail(e).filter(u -> u.getAccountStatus() == AccountStatus.ACTIVE).ifPresent(u ->
                email.sendPasswordResetEmail(u.getEmail(), u.getFullName(), oneTime.issue(u.getId(), OneTimeToken.Type.PASSWORD_RESET, resetTtl)));
        return generic;
    }

    public MessageResponse resetPassword(ResetPasswordRequest req) {
        if (!req.password().equals(req.confirmPassword())) {
            throw ApiException.fieldError("confirmPassword", "Passwords do not match.");
        }
        String userId = oneTime.consume(req.token(), OneTimeToken.Type.PASSWORD_RESET);
        User u = users.findById(userId).orElseThrow(() -> ApiException.badRequest("This link is invalid or has expired. Please request a new one."));
        u.setPasswordHash(encoder.encode(req.password()));
        u.setFailedLoginAttempts(0);
        u.setLockedUntil(null);
        u.setTokensValidAfter(Instant.now());   // kills access tokens issued before the reset
        u.setUpdatedAt(Instant.now());
        users.save(u);
        refreshTokens.revokeAllForUser(u.getId(), "PASSWORD_RESET");
        return new MessageResponse("Your password has been reset. Please sign in with your new password.");
    }

    // ------------------------------------------------------------------ helpers
    private AuthResponse authResponse(User u) {
        return new AuthResponse(jwt.generateAccessToken(u), "Bearer", jwt.getExpiresInSeconds(), UserResponse.from(u));
    }

    private void requireEmailConfigured() {
        if (!email.isConfigured()) {
            throw ApiException.withCode(HttpStatus.SERVICE_UNAVAILABLE, "Email delivery is not configured on this server.", "EMAIL_NOT_CONFIGURED");
        }
    }

    static Role parsePublicRole(String raw) {
        if (raw == null || raw.isBlank()) return Role.DEVELOPER;
        Role role;
        try {
            role = Role.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.fieldError("role", "Select a valid role.");
        }
        if (!PUBLIC_ROLES.contains(role)) {
            throw ApiException.forbidden("This role cannot be selected during registration.");
        }
        return role;
    }

    public static String normalizeEmail(String raw) { return raw == null ? "" : raw.toLowerCase(Locale.ROOT).trim(); }

    static String cleanName(String raw) { return raw.replaceAll("\\p{Cntrl}", "").replaceAll("\\s+", " ").trim(); }
}
