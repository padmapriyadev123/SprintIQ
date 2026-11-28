package com.sprintiq.controller;

import com.sprintiq.dto.AuthDtos.UserResponse;
import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.UserRepository;
import com.sprintiq.security.UserPrincipal;
import com.sprintiq.service.AuthService;
import com.sprintiq.service.RefreshTokenService;
import com.sprintiq.util.StrongPassword;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

/** User administration - ADMIN only (enforced in SecurityConfig AND by @PreAuthorize). */
@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {
    public record CreateUserRequest(@NotBlank @Size(min = 2, max = 100) String name,
                                    @NotBlank @Email @Size(max = 254) String email,
                                    @NotBlank @StrongPassword String password,
                                    @NotNull Role role) {}
    public record RoleRequest(@NotNull Role role) {}
    public record StatusRequest(@NotNull AccountStatus status) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final RefreshTokenService refreshTokens;

    public AdminUserController(UserRepository users, PasswordEncoder encoder, RefreshTokenService refreshTokens) {
        this.users = users; this.encoder = encoder; this.refreshTokens = refreshTokens;
    }

    @GetMapping
    public List<UserResponse> list() { return users.findAll().stream().map(UserResponse::from).toList(); }

    /** Controlled provisioning - the only API path that can create ADMIN accounts. */
    @PostMapping
    public ResponseEntity<UserResponse> create(@Valid @RequestBody CreateUserRequest req) {
        String email = AuthService.normalizeEmail(req.email());
        if (users.existsByEmail(email)) throw ApiException.conflict("An account with this email already exists.");
        User u = new User();
        u.setFullName(req.name().trim());
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(req.password()));
        u.setRole(req.role());
        u.setEmailVerified(true);
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(UserResponse.from(users.save(u)));
        } catch (DuplicateKeyException e) {
            throw ApiException.conflict("An account with this email already exists.");
        }
    }

    @PatchMapping("/{id}/role")
    public UserResponse changeRole(@PathVariable String id, @Valid @RequestBody RoleRequest req, @AuthenticationPrincipal UserPrincipal me) {
        User u = find(id);
        if (u.getId().equals(me.getId())) throw ApiException.forbidden("You cannot change your own role.");
        if (u.getRole() == Role.ADMIN && req.role() != Role.ADMIN) guardLastAdmin();
        u.setRole(req.role());
        u.setUpdatedAt(Instant.now());
        return UserResponse.from(users.save(u)); // role is re-read from the DB on every request, so this takes effect immediately
    }

    @PatchMapping("/{id}/status")
    public UserResponse changeStatus(@PathVariable String id, @Valid @RequestBody StatusRequest req, @AuthenticationPrincipal UserPrincipal me) {
        User u = find(id);
        if (u.getId().equals(me.getId())) throw ApiException.forbidden("You cannot change your own account status.");
        if (req.status() == AccountStatus.DISABLED) {
            if (u.getRole() == Role.ADMIN && u.getAccountStatus() == AccountStatus.ACTIVE) guardLastAdmin();
            refreshTokens.revokeAllForUser(u.getId(), "ADMIN");
            u.setTokensValidAfter(Instant.now());
        }
        u.setAccountStatus(req.status());
        u.setUpdatedAt(Instant.now());
        return UserResponse.from(users.save(u));
    }

    private void guardLastAdmin() {
        if (users.countByRoleAndAccountStatus(Role.ADMIN, AccountStatus.ACTIVE) <= 1) {
            throw ApiException.conflict("At least one active administrator must remain.");
        }
    }

    private User find(String id) { return users.findById(id).orElseThrow(() -> ApiException.notFound("User not found.")); }
}
