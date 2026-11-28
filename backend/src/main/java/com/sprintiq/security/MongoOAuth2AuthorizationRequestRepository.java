package com.sprintiq.security;

import com.sprintiq.entity.OAuthState;
import com.sprintiq.repository.OAuthStateRepository;
import com.sprintiq.util.TokenUtil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Optional;
import org.springframework.security.oauth2.client.web.AuthorizationRequestRepository;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.stereotype.Component;

/**
 * Stateless (no HTTP session) store for the OAuth2 authorization request.
 * The "state" parameter returned by Google is the lookup key, AND the browser must present the random binding
 * cookie that was issued when the flow started - an attacker cannot make a victim finish the attacker's flow.
 */
@Component
public class MongoOAuth2AuthorizationRequestRepository implements AuthorizationRequestRepository<OAuth2AuthorizationRequest> {
    /** Request attribute carrying the user id of an in-progress account-link flow (read by the success handler). */
    public static final String LINK_USER_ATTR = "siq.oauth.linkUserId";
    /** Request attribute set by the resolver before the request is saved. */
    public static final String PENDING_LINK_USER_ATTR = "siq.oauth.pendingLinkUserId";
    static final Duration TTL = Duration.ofMinutes(10);

    private final OAuthStateRepository states;
    private final OAuthCookieService cookies;

    public MongoOAuth2AuthorizationRequestRepository(OAuthStateRepository states, OAuthCookieService cookies) {
        this.states = states;
        this.cookies = cookies;
    }

    @Override
    public OAuth2AuthorizationRequest loadAuthorizationRequest(HttpServletRequest request) {
        return find(request).map(MongoOAuth2AuthorizationRequestRepository::toRequest).orElse(null);
    }

    @Override
    public void saveAuthorizationRequest(OAuth2AuthorizationRequest authorizationRequest, HttpServletRequest request,
                                         HttpServletResponse response) {
        if (authorizationRequest == null) {
            removeAuthorizationRequest(request, response);
            return;
        }
        String binding = TokenUtil.randomToken(32);
        OAuthState s = new OAuthState();
        s.setState(authorizationRequest.getState());
        s.setBindingHash(TokenUtil.sha256Hex(binding));
        s.setAuthorizationUri(authorizationRequest.getAuthorizationUri());
        s.setAuthorizationRequestUri(authorizationRequest.getAuthorizationRequestUri());
        s.setClientId(authorizationRequest.getClientId());
        s.setRedirectUri(authorizationRequest.getRedirectUri());
        s.setScopes(authorizationRequest.getScopes() == null ? null : authorizationRequest.getScopes().stream().toList());
        s.setAdditionalParameters(new HashMap<>(authorizationRequest.getAdditionalParameters()));
        s.setAttributes(new HashMap<>(authorizationRequest.getAttributes()));
        Object link = request.getAttribute(PENDING_LINK_USER_ATTR);
        s.setLinkUserId(link instanceof String id ? id : null);
        s.setExpiresAt(Instant.now().plus(TTL));
        states.save(s);
        cookies.set(response, OAuthCookieService.BINDING_COOKIE, binding, OAuthCookieService.BINDING_PATH, TTL);
        cookies.clear(response, OAuthCookieService.LINK_INTENT_COOKIE, OAuthCookieService.LINK_PATH); // intent is single-use
    }

    /** Spring Security 6.x signature. */
    public OAuth2AuthorizationRequest removeAuthorizationRequest(HttpServletRequest request, HttpServletResponse response) {
        OAuth2AuthorizationRequest r = removeAuthorizationRequest(request);
        cookies.clear(response, OAuthCookieService.BINDING_COOKIE, OAuthCookieService.BINDING_PATH);
        return r;
    }

    /** Older signature kept for interface compatibility. The state is single-use: it is deleted as soon as it is read. */
    public OAuth2AuthorizationRequest removeAuthorizationRequest(HttpServletRequest request) {
        Optional<OAuthState> found = find(request);
        found.ifPresent(s -> {
            states.deleteById(s.getState());
            request.setAttribute(LINK_USER_ATTR, s.getLinkUserId());
        });
        return found.map(MongoOAuth2AuthorizationRequestRepository::toRequest).orElse(null);
    }

    private Optional<OAuthState> find(HttpServletRequest request) {
        String state = request.getParameter("state");
        String binding = cookies.read(request, OAuthCookieService.BINDING_COOKIE);
        if (state == null || state.isBlank() || state.length() > 512 || binding == null || binding.isBlank()) return Optional.empty();
        return states.findById(state)
                .filter(s -> s.getExpiresAt() != null && s.getExpiresAt().isAfter(Instant.now()))
                .filter(s -> MessageDigest.isEqual(s.getBindingHash().getBytes(StandardCharsets.UTF_8),
                        TokenUtil.sha256Hex(binding).getBytes(StandardCharsets.UTF_8)));
    }

    private static OAuth2AuthorizationRequest toRequest(OAuthState s) {
        Map<String, Object> additional = s.getAdditionalParameters() == null ? Map.of() : s.getAdditionalParameters();
        Map<String, Object> attributes = s.getAttributes() == null ? Map.of() : s.getAttributes();
        return OAuth2AuthorizationRequest.authorizationCode()
                .authorizationUri(s.getAuthorizationUri())
                .clientId(s.getClientId())
                .redirectUri(s.getRedirectUri())
                .scopes(s.getScopes() == null ? new LinkedHashSet<>() : new LinkedHashSet<>(s.getScopes()))
                .state(s.getState())
                .additionalParameters(additional)
                .attributes(attributes)
                .authorizationRequestUri(s.getAuthorizationRequestUri())
                .build();
    }
}
