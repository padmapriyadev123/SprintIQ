package com.sprintiq.service;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.repository.UserRepository;
import com.sprintiq.service.OAuthLoginException.Code;
import com.sprintiq.util.TokenUtil;
import java.time.Instant;
import java.util.ArrayList;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Account rules for Google sign-in:
 *  1. Google id (sub) already linked  -> that user signs in (if ACTIVE).
 *  2. Google email not verified        -> rejected.
 *  3. Email belongs to an existing account -> NEVER auto-linked (account-takeover risk); the owner must sign in with
 *     their password and link Google from Settings.
 *  4. Otherwise -> new account, role DEVELOPER (never ADMIN), random unusable password hash.
 */
@Service
public class GoogleAuthService {
    private static final Logger log = LoggerFactory.getLogger(GoogleAuthService.class);

    public record GoogleProfile(String sub, String email, boolean emailVerified, String name) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;

    public GoogleAuthService(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    public User loginOrRegister(GoogleProfile p) {
        validate(p);
        var linked = users.findByGoogleSub(p.sub());
        if (linked.isPresent()) {
            User u = linked.get();
            if (u.getAccountStatus() != AccountStatus.ACTIVE) throw new OAuthLoginException(Code.ACCOUNT_DISABLED);
            return u;
        }
        String email = AuthService.normalizeEmail(p.email());
        if (users.findByEmail(email).isPresent()) throw new OAuthLoginException(Code.LINK_REQUIRED);

        User u = new User();
        u.setEmail(email);
        u.setFullName(displayName(p, email));
        u.setPasswordHash(encoder.encode(TokenUtil.randomToken(32))); // nobody knows it; set one later via "Forgot password"
        u.setRole(Role.DEVELOPER);
        u.setAccountStatus(AccountStatus.ACTIVE);
        u.setEmailVerified(true);                                     // Google verified the address
        u.setGoogleSub(p.sub());
        u.setGoogleEmail(email);
        u.setGoogleLinkedAt(Instant.now());
        u.setAuthProviders(new ArrayList<>(java.util.List.of("GOOGLE")));
        try {
            User saved = users.save(u);
            log.info("Created account via Google sign-in (user id {})", saved.getId());
            return saved;
        } catch (DuplicateKeyException e) {
            throw new OAuthLoginException(Code.LINK_REQUIRED);        // lost a race with another registration
        }
    }

    /** Links Google to an account whose owner is currently signed in (the user id comes from a server-issued intent). */
    public User link(String userId, GoogleProfile p) {
        validate(p);
        User u = users.findById(userId).orElseThrow(() -> new OAuthLoginException(Code.SERVER_ERROR));
        if (u.getAccountStatus() != AccountStatus.ACTIVE) throw new OAuthLoginException(Code.ACCOUNT_DISABLED);
        var owner = users.findByGoogleSub(p.sub());
        if (owner.isPresent() && !owner.get().getId().equals(u.getId())) throw new OAuthLoginException(Code.ALREADY_LINKED);
        if (u.getGoogleSub() != null && !u.getGoogleSub().equals(p.sub())) throw new OAuthLoginException(Code.ALREADY_LINKED);

        u.setGoogleSub(p.sub());
        u.setGoogleEmail(AuthService.normalizeEmail(p.email()));
        u.setGoogleLinkedAt(Instant.now());
        if (u.getAuthProviders() == null) u.setAuthProviders(new ArrayList<>(java.util.List.of("LOCAL")));
        if (!u.getAuthProviders().contains("GOOGLE")) u.getAuthProviders().add("GOOGLE");
        if (AuthService.normalizeEmail(p.email()).equals(u.getEmail())) u.setEmailVerified(true); // same mailbox proven by Google
        u.setUpdatedAt(Instant.now());
        try {
            return users.save(u);
        } catch (DuplicateKeyException e) {
            throw new OAuthLoginException(Code.ALREADY_LINKED);
        }
    }

    private static void validate(GoogleProfile p) {
        if (p == null || p.sub() == null || p.sub().isBlank() || p.email() == null || p.email().isBlank()) {
            throw new OAuthLoginException(Code.INVALID_PROFILE);
        }
        if (!p.emailVerified()) throw new OAuthLoginException(Code.UNVERIFIED_EMAIL);
    }

    private static String displayName(GoogleProfile p, String email) {
        String n = p.name() == null ? "" : AuthService.cleanName(p.name());
        if (n.length() < 2) n = email.substring(0, email.indexOf('@'));
        return n.length() > 100 ? n.substring(0, 100) : n;
    }
}
