package com.sprintiq.security;

import com.sprintiq.entity.OneTimeToken;
import com.sprintiq.service.OneTimeTokenService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import java.util.function.Consumer;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestCustomizers;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;

/**
 * Builds the Google authorization request: PKCE on, account chooser forced, and - for the account-linking flow -
 * consumes the single-use link intent (issued to a signed-in user) from its HttpOnly cookie.
 */
public class GoogleAuthorizationRequestResolver implements OAuth2AuthorizationRequestResolver {
    private final DefaultOAuth2AuthorizationRequestResolver delegate;
    private final OneTimeTokenService oneTime;
    private final OAuthCookieService cookies;

    public GoogleAuthorizationRequestResolver(ClientRegistrationRepository repo, String baseUri,
                                              OneTimeTokenService oneTime, OAuthCookieService cookies) {
        this.delegate = new DefaultOAuth2AuthorizationRequestResolver(repo, baseUri);
        Consumer<OAuth2AuthorizationRequest.Builder> custom = OAuth2AuthorizationRequestCustomizers.withPkce()
                .andThen(b -> b.additionalParameters(p -> p.put("prompt", "select_account")));
        this.delegate.setAuthorizationRequestCustomizer(custom);
        this.oneTime = oneTime;
        this.cookies = cookies;
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
        return track(request, delegate.resolve(request));
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request, String clientRegistrationId) {
        return track(request, delegate.resolve(request, clientRegistrationId));
    }

    private OAuth2AuthorizationRequest track(HttpServletRequest request, OAuth2AuthorizationRequest authorizationRequest) {
        if (authorizationRequest == null) return null;
        String intent = cookies.read(request, OAuthCookieService.LINK_INTENT_COOKIE);
        if (intent != null && !intent.isBlank()) {
            try {
                request.setAttribute(MongoOAuth2AuthorizationRequestRepository.PENDING_LINK_USER_ATTR,
                        oneTime.consume(intent, OneTimeToken.Type.GOOGLE_LINK));
            } catch (RuntimeException e) {
                return null; // invalid/expired/replayed intent: refuse to start any flow
            }
        }
        return authorizationRequest;
    }
}
