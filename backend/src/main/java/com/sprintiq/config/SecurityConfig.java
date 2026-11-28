
package com.sprintiq.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprintiq.repository.UserRepository;
import com.sprintiq.security.GoogleAuthorizationRequestResolver;
import com.sprintiq.security.GoogleOAuthFailureHandler;
import com.sprintiq.security.GoogleOAuthSuccessHandler;
import com.sprintiq.security.JwtAuthFilter;
import com.sprintiq.security.JwtService;
import com.sprintiq.security.MongoOAuth2AuthorizationRequestRepository;
import com.sprintiq.security.OAuthCookieService;
import com.sprintiq.service.OneTimeTokenService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import java.util.Map;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizedClientRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.web.cors.CorsConfigurationSource;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private static final ObjectMapper JSON = new ObjectMapper();

    /**
     * Google's access token is not needed after sign-in,
     * so it is deliberately not persisted anywhere.
     */
    private static final OAuth2AuthorizedClientRepository DISCARD_GOOGLE_TOKENS =
            new OAuth2AuthorizedClientRepository() {

                @Override
                public <T extends OAuth2AuthorizedClient> T loadAuthorizedClient(
                        String id,
                        Authentication principal,
                        HttpServletRequest request) {
                    return null;
                }

                @Override
                public void saveAuthorizedClient(
                        OAuth2AuthorizedClient client,
                        Authentication principal,
                        HttpServletRequest request,
                        HttpServletResponse response) {
                }

                @Override
                public void removeAuthorizedClient(
                        String id,
                        Authentication principal,
                        HttpServletRequest request,
                        HttpServletResponse response) {
                }
            };

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration config) throws Exception {

        return config.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain filterChain(
            HttpSecurity http,
            JwtService jwtService,
            UserRepository users,
            @Qualifier("corsConfigurationSource")
            CorsConfigurationSource cors,
            ObjectProvider<ClientRegistrationRepository> googleClients,
            MongoOAuth2AuthorizationRequestRepository oauthStateRepo,
            GoogleOAuthSuccessHandler oauthSuccess,
            GoogleOAuthFailureHandler oauthFailure,
            OneTimeTokenService oneTimeTokens,
            OAuthCookieService oauthCookies,
            @Value("${app.cookie.secure:false}") boolean cookieSecure,
            @Value("${app.cookie.same-site:Lax}") String sameSite)
            throws Exception {

        // CSRF protection for cookie-authenticated endpoints.
        CookieCsrfTokenRepository csrfRepo =
                CookieCsrfTokenRepository.withHttpOnlyFalse();

        csrfRepo.setCookiePath("/");
        csrfRepo.setCookieCustomizer(
                cookie -> cookie.secure(cookieSecure).sameSite(sameSite)
        );

        http
            .cors(corsConfig -> corsConfig.configurationSource(cors))

            .csrf(csrf -> csrf
                .csrfTokenRepository(csrfRepo)
                .csrfTokenRequestHandler(
                    new CsrfTokenRequestAttributeHandler()
                )
                .requireCsrfProtectionMatcher(
                    new OrRequestMatcher(
                        new AntPathRequestMatcher(
                            "/api/auth/refresh", "POST"
                        ),
                        new AntPathRequestMatcher(
                            "/api/auth/logout", "POST"
                        )
                    )
                )
            )

            .sessionManagement(session ->
                session.sessionCreationPolicy(
                    SessionCreationPolicy.STATELESS
                )
            )

            .httpBasic(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable)

            .exceptionHandling(exception -> exception
                .authenticationEntryPoint((request, response, ex) ->
                    writeJson(
                        response,
                        401,
                        "Authentication required."
                    )
                )
                .accessDeniedHandler((request, response, ex) ->
                    writeJson(
                        response,
                        403,
                        "You do not have permission to perform this action."
                    )
                )
            )

            .authorizeHttpRequests(auth -> auth

                .requestMatchers(
                    HttpMethod.OPTIONS, "/**"
                ).permitAll()

                .requestMatchers("/error").permitAll()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/auth/register",
                    "/api/auth/login",
                    "/api/auth/refresh",
                    "/api/auth/logout",
                    "/api/auth/verify-email",
                    "/api/auth/resend-verification",
                    "/api/auth/forgot-password",
                    "/api/auth/reset-password"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/auth/csrf",
                    "/api/auth/providers"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/oauth2/authorization/**",
                    "/api/login/oauth2/code/**"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/actuator/health",
                    "/actuator/health/**"
                ).permitAll()

                .requestMatchers("/api/admin/**")
                .hasRole("ADMIN")

                .requestMatchers("/api/**")
                .authenticated()

                .anyRequest()
                .denyAll()
            )

            .addFilterBefore(
                new JwtAuthFilter(jwtService, users),
                UsernamePasswordAuthenticationFilter.class
            );

        // Google OAuth2 login.
        // Google tokens are not persisted or reused.
        ClientRegistrationRepository google =
                googleClients.getIfAvailable();

        if (google != null) {

            http.oauth2Login(oauth -> oauth

                .loginPage(
                    "/api/oauth2/authorization/google"
                )

                .authorizationEndpoint(endpoint -> endpoint

                    .authorizationRequestRepository(
                        oauthStateRepo
                    )

                    .authorizationRequestResolver(
                        new GoogleAuthorizationRequestResolver(
                            google,
                            "/api/oauth2/authorization",
                            oneTimeTokens,
                            oauthCookies
                        )
                    )
                )

                .redirectionEndpoint(endpoint ->
                    endpoint.baseUri(
                        "/api/login/oauth2/code/*"
                    )
                )

                .authorizedClientRepository(
                    DISCARD_GOOGLE_TOKENS
                )

                .successHandler(oauthSuccess)
                .failureHandler(oauthFailure)
            );
        }

        return http.build();
    }

    private static void writeJson(
            HttpServletResponse response,
            int status,
            String message) throws java.io.IOException {

        response.setStatus(status);
        response.setContentType(
            MediaType.APPLICATION_JSON_VALUE
        );
        response.setCharacterEncoding("UTF-8");

        response.getWriter().write(
            JSON.writeValueAsString(
                Map.of("message", message)
            )
        );
    }
}
