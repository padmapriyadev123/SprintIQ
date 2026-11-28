package com.sprintiq.entity;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Getter
@Setter
@Document(collection = "users")
public class User {
    @Id
    private String id;
    private String fullName;
    @Indexed(unique = true)
    private String email;
    private String passwordHash;
    private Role role = Role.DEVELOPER;
    private AccountStatus accountStatus = AccountStatus.ACTIVE;
    private boolean emailVerified = false;
    private int failedLoginAttempts = 0;
    private Instant lockedUntil;
    /** Access tokens issued before this instant are rejected (set on password reset / forced sign-out). */
    private Instant tokensValidAfter;
    /** Google "sub" (stable account id). Unique + sparse: only Google-linked users have it. Never used for authorization. */
    @Indexed(unique = true, sparse = true)
    private String googleSub;
    private String googleEmail;
    private Instant googleLinkedAt;
    /** LOCAL (email/password usable) and/or GOOGLE. Legacy users without the field are treated as LOCAL. */
    private List<String> authProviders = new ArrayList<>(List.of("LOCAL"));
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    public void setEmail(String email) { this.email = email == null ? null : email.toLowerCase().trim(); }
}
