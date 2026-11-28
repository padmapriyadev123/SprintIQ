package com.sprintiq.entity;

import java.time.Instant;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/** Single-use email-verification / password-reset token. Only the hash is stored. */
@Getter
@Setter
@Document(collection = "one_time_tokens")
@CompoundIndex(name = "user_type", def = "{'userId': 1, 'type': 1}")
public class OneTimeToken {
    public enum Type { EMAIL_VERIFICATION, PASSWORD_RESET, GOOGLE_LINK }

    @Id
    private String id;
    private String userId;
    private Type type;
    @Indexed(unique = true)
    private String tokenHash;
    @Indexed(expireAfterSeconds = 0)
    private Instant expiresAt;
    private Instant usedAt;
    private Instant createdAt = Instant.now();
}
