package com.sprintiq.security;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

/** Authenticated identity. Always built from the database record, never from client-supplied values. */
public class UserPrincipal implements UserDetails {
    private final String id;
    private final String email;
    private final String fullName;
    private final Role role;
    private final String passwordHash;
    private final boolean enabled;
    private final boolean nonLocked;

    public UserPrincipal(String id, String email, String fullName, Role role, String passwordHash,
                         boolean enabled, boolean nonLocked) {
        this.id = id; this.email = email; this.fullName = fullName; this.role = role;
        this.passwordHash = passwordHash; this.enabled = enabled; this.nonLocked = nonLocked;
    }

    public static UserPrincipal from(User u) {
        boolean notLocked = u.getLockedUntil() == null || u.getLockedUntil().isBefore(Instant.now());
        return new UserPrincipal(u.getId(), u.getEmail(), u.getFullName(), u.getRole(), u.getPasswordHash(),
                u.getAccountStatus() == AccountStatus.ACTIVE, notLocked);
    }

    public String getId() { return id; }
    public String getEmail() { return email; }
    public String getFullName() { return fullName; }
    public Role getRole() { return role; }
    public boolean isAdmin() { return role == Role.ADMIN; }

    @Override public Collection<? extends GrantedAuthority> getAuthorities() { return List.of(new SimpleGrantedAuthority("ROLE_" + role.name())); }
    @Override public String getPassword() { return passwordHash; }
    @Override public String getUsername() { return email; }
    @Override public boolean isAccountNonExpired() { return true; }
    @Override public boolean isAccountNonLocked() { return nonLocked; }
    @Override public boolean isCredentialsNonExpired() { return true; }
    @Override public boolean isEnabled() { return enabled; }
}
