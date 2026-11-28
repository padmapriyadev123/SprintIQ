package com.sprintiq.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;

/**
 * Google is enabled only when GOOGLE_CLIENT_ID is set, so the app (and email/password login) runs without it.
 * The redirect URI is built from OAUTH_PUBLIC_BASE_URL and must exactly match the URI registered in Google Cloud.
 */
@Configuration
public class GoogleOAuthConfig {

    @Bean
    @ConditionalOnExpression("'${app.oauth.google.client-id:}'.length() > 0")
    public ClientRegistrationRepository clientRegistrationRepository(
            @Value("${app.oauth.google.client-id}") String clientId,
            @Value("${app.oauth.google.client-secret:}") String clientSecret,
            @Value("${app.oauth.public-base-url}") String publicBaseUrl) {
        if (clientSecret == null || clientSecret.isBlank()) {
            throw new IllegalStateException("GOOGLE_CLIENT_ID is set but GOOGLE_CLIENT_SECRET is missing.");
        }
        ClientRegistration google = CommonOAuth2Provider.GOOGLE.getBuilder("google")
                .clientId(clientId)
                .clientSecret(clientSecret)
                .redirectUri(publicBaseUrl.replaceAll("/+$", "") + "/api/login/oauth2/code/{registrationId}")
                .scope("openid", "profile", "email")
                .build();
        return new InMemoryClientRegistrationRepository(google);
    }
}
