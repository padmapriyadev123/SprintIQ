package com.sprintiq.startup;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.repository.UserRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class AdminBootstrapRunnerTest {
    UserRepository users = mock(UserRepository.class);
    BCryptPasswordEncoder enc = new BCryptPasswordEncoder(4);

    private AdminBootstrapRunner runner(String email, String pw, boolean promote) {
        return new AdminBootstrapRunner(users, enc, email, pw, "Root", promote);
    }

    @Test void doesNothingWhenAnAdminAlreadyExists() {
        when(users.existsByRole(Role.ADMIN)).thenReturn(true);
        runner("boss@x.com", "Str0ng!Passw0rd", true).run(null);
        verify(users, never()).save(any());
        verify(users, never()).findByEmail(any());
    }

    @Test void createsFirstAdminWithBcryptHash() {
        runner("Boss@X.com", "Str0ng!Passw0rd", false).run(null);
        verify(users).save(argThat((User u) -> u.getRole() == Role.ADMIN && u.getEmail().equals("boss@x.com")
                && u.getPasswordHash().startsWith("$2") && u.isEmailVerified() && u.getAccountStatus() == AccountStatus.ACTIVE));
    }

    @Test void neverOverwritesAnExistingAccountByDefault() {
        User existing = new User(); existing.setEmail("boss@x.com"); existing.setRole(Role.DEVELOPER); existing.setPasswordHash("$2a$original");
        when(users.findByEmail("boss@x.com")).thenReturn(Optional.of(existing));
        runner("boss@x.com", "Str0ng!Passw0rd", false).run(null);
        verify(users, never()).save(any());
        assertEquals(Role.DEVELOPER, existing.getRole());
        assertEquals("$2a$original", existing.getPasswordHash());
    }

    @Test void explicitPromotionChangesOnlyTheRole() {
        User existing = new User(); existing.setEmail("boss@x.com"); existing.setRole(Role.DEVELOPER); existing.setPasswordHash("$2a$original"); existing.setFullName("Real Name");
        when(users.findByEmail("boss@x.com")).thenReturn(Optional.of(existing));
        runner("boss@x.com", "Str0ng!Passw0rd", true).run(null);
        assertEquals(Role.ADMIN, existing.getRole());
        assertEquals("$2a$original", existing.getPasswordHash());
        assertEquals("Real Name", existing.getFullName());
    }

    @Test void weakBootstrapPasswordRefusesToStart() {
        assertThrows(IllegalStateException.class, () -> runner("boss@x.com", "weak", false).run(null));
    }

    @Test void missingConfigurationIsANoOp() {
        runner("", "", false).run(null);
        verify(users, never()).save(any());
    }
}
