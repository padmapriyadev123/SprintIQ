package com.sprintiq.entity;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Server-side copy of an in-flight OAuth2 authorization request, keyed by the OAuth "state" value.
 * Bound to the initiating browser by the hash of a random HttpOnly cookie (prevents login CSRF / state injection).
 * Short-lived: MongoDB's TTL monitor deletes it after expiry; it is also deleted on first use.
 */
@Getter
@Setter
@Document(collection = "oauth_states")
public class OAuthState {
    @Id
    private String state;
    private String bindingHash;
    private String authorizationUri;
    private String authorizationRequestUri;
    private String clientId;
    private String redirectUri;
    private List<String> scopes;
    private Map<String, Object> additionalParameters;
    private Map<String, Object> attributes;
    /** Set only when an already signed-in user is linking a Google account. */
    private String linkUserId;
    @Indexed(expireAfterSeconds = 0)
    private Instant expiresAt;
}
