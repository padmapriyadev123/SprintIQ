package com.sprintiq.entity;

import java.time.Instant;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/** Only the SHA-256 of the refresh token is stored. Documents are removed by MongoDB's TTL monitor after expiry. */
@Getter
@Setter
@Document(collection = "refresh_tokens")
public class RefreshToken {
    @Id
    private String id;
    @Indexed
    private String userId;
    @Indexed(unique = true)
    private String tokenHash;
    @Indexed
    private String tokenFamilyId;
    @Indexed(expireAfterSeconds = 0)
    private Instant expiresAt;
    private Instant revokedAt;
    /** ROTATED, LOGOUT, REUSE_DETECTED, PASSWORD_RESET, ADMIN */
    private String revokedReason;
    private boolean persistent;
    private Instant familyCreatedAt;
    private Instant createdAt = Instant.now();
}
