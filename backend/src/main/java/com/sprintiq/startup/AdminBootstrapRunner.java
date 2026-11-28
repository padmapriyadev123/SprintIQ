package com.sprintiq.startup;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.repository.UserRepository;
import com.sprintiq.service.AuthService;
import com.sprintiq.util.PasswordPolicy;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * First-ADMIN bootstrap, safe to leave configured:
 *  - does NOTHING if any ADMIN account already exists (active or not);
 *  - never changes the password, name or status of an existing account;
 *  - an already-registered email is promoted only with ADMIN_BOOTSTRAP_PROMOTE_EXISTING=true (role change only).
 * The password is never logged.
 */
@Component
@Order(2)
@ConditionalOnProperty(name = "app.startup-tasks.enabled", havingValue = "true", matchIfMissing = true)
public class AdminBootstrapRunner implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final String email, password, name;
    private final boolean promoteExisting;

    public AdminBootstrapRunner(UserRepository users, PasswordEncoder encoder,
                                @Value("${app.bootstrap.admin-email:}") String email,
                                @Value("${app.bootstrap.admin-password:}") String password,
                                @Value("${app.bootstrap.admin-name:System Administrator}") String name,
                                @Value("${app.bootstrap.promote-existing:false}") boolean promoteExisting) {
        this.users = users; this.encoder = encoder; this.email = email; this.password = password; this.name = name;
        this.promoteExisting = promoteExisting;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (users.existsByRole(Role.ADMIN)) return; // an administrator exists: never touch anything
        if (!StringUtils.hasText(email) || !StringUtils.hasText(password)) {
            log.warn("No ADMIN account exists. Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD and restart to create the first administrator.");
            return;
        }
        String normalized = AuthService.normalizeEmail(email);
        Optional<User> existing = users.findByEmail(normalized);
        if (existing.isPresent()) {
            if (!promoteExisting) {
                log.error("Bootstrap skipped: {} is already registered. Set ADMIN_BOOTSTRAP_PROMOTE_EXISTING=true to promote that account (its password is NOT changed), or use another email.", normalized);
                return;
            }
            User u = existing.get();
            u.setRole(Role.ADMIN);
            users.save(u);
            log.info("Existing account {} promoted to ADMIN. Remove ADMIN_BOOTSTRAP_* from the environment now.", normalized);
            return;
        }
        if (!PasswordPolicy.isStrong(password)) {
            throw new IllegalStateException("ADMIN_BOOTSTRAP_PASSWORD does not meet the password policy (8-72 chars, upper, lower, digit, symbol).");
        }
        User u = new User();
        u.setEmail(normalized);
        u.setFullName(name);
        u.setPasswordHash(encoder.encode(password));
        u.setRole(Role.ADMIN);
        u.setAccountStatus(AccountStatus.ACTIVE);
        u.setEmailVerified(true);
        users.save(u);
        log.info("Bootstrap administrator created for {}. Remove ADMIN_BOOTSTRAP_* from the environment now.", normalized);
    }
}
